---
name: bus-kafka-dotnet
description: >-
  How the services use the Kafka transport of the JorgeCostaMacia.Bus family
  — the decisions on top of the library (see `bus-dotnet` for what every
  transport shares; the library's own mechanics are in its README). Use when
  naming or creating topics, choosing partitions, touching consumer groups,
  thinking about message keys or ordering on Kafka, reading parked messages,
  or giving a service its broker credentials. It encodes: the topic is the
  route with the contracts' major, partitions declared per service in the
  admin map, no message key on purpose, the consumer group as a stable
  contract named after the handler, parked messages in .error, and one
  broker user per service.
---

# The bus on Kafka — how we use it

The decisions the services make on top of `JorgeCostaMacia.Bus.Kafka`. The README in [bus-kafka-dotnet](https://github.com/JorgeCostaMacia/bus-kafka-dotnet) tells how the library works inside: its error handling, its throttling defaults, its health checks. This skill tells what a service decides.

## Topics

- **A topic is a route**: `<service>.v{major}.<module>.<action>.{command|event}`, the module in kebab case. The major is read from the contracts assembly — `typeof(XBusPresentationContext).Assembly.GetName().Version?.Major` — so it is the contracts package's major and moves only with it.
- **The admin map, in the contracts package, creates the topics** with their partition count. The producer map registers the same messages without a count. The host composes both maps: the service's own first, then those of every consumed service.
- **The partition count only applies when the admin creates the topic.** The admin worker is idempotent: it does not touch a topic that already exists. So a new count in the contracts changes nothing on the broker. A new count ships as a **new contracts major**: the routes carry the major, so the admin creates new topics with the new count. Their consumer groups are new too (the group is the route). By default they start from the beginning of the new topics (`AutoOffsetReset` `Earliest`), so no message sent there is lost; a service can choose otherwise (see below). The messages that nobody consumed on the old major's topics stay there unread. Let the old consumers drain them before the move, or accept the loss (a message that a scheduled job sends again is no loss).
- **Partitions are the unit of parallelism**, declared per service as two literals — events and commands. A command that fans out into many (one per page) needs as many command partitions as the consumers that share them. A service whose commands don't fan out can keep fewer.

## No message key

The producer sends messages **without a key**: two messages for one aggregate can land on different partitions, and two consumers can handle them at once. That is deliberate, because the services' ids are too heterogeneous to key by. The consumer defends the order instead: version in the data, strict guard, optimistic concurrency (see `messaging`). Don't add a key to "fix" ordering.

## Consumer groups

- **The group id is the handler's or subscriber's route** (`{command route}.handler`, `{…}.on.{event route}.subscriber`). It is a **stable contract**: Kafka keeps the group's offsets under it. A renamed route starts a new group from scratch and abandons the position of the old group.
- Each handler and subscriber is its own group. So every service, and every subscriber in a service, receives every event of a topic it subscribes to.
- **Where a new group starts is a per-service choice.** A group has no stored offset on its first start, after a renamed route, on a new major, or when its offsets expired while the group did not run. The library starts such a group at `Earliest`, the at-least-once bias. The group replays what the topic still holds and does not skip what producers published before it joined. If the handling of a service reaches people (an email, a report), the service sets `Bus:Consumer:AutoOffsetReset` to `Latest` instead, because a replay sends everything again. The price: no message published before the group exists reaches it. So on a new major, that service deploys before its producers move. A group with offsets keeps them either way. The setting only acts on a new group, and you do not have to recreate a group to apply it.

## Parked messages

The bus does not retry a message after a `ValidationException` or after the last step of the ladder. That message goes to **`<topic>.error`**, with the exception and the failing group. A message that the consumer cannot even read goes to `<topic>.fault`. Both are topics: you read and replay a parked message from there, and it is never lost.

## Credentials

- `Bus:Producer`, `Bus:Consumer` and `Bus:Admin` each carry `BootstrapServers`, `SaslUsername`, `SaslPassword`. The passwords are secrets — user secrets locally, the deployment's secret in production — never in `appsettings*.json`.
- **One broker user per service**: a service never connects with another's credentials, so ACLs and the broker's logs name the real client.
