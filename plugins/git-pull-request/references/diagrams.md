# Before and after diagrams

Diagrams go in the body as Mermaid code blocks; GitHub renders them, so nothing is uploaded.

## Layout

- A `###` heading, one sentence saying what changed in the architecture, then the legend once, then **Before** and **After** one under the other. Mermaid does not render inside a table.
- Both diagrams use the same node ids and labels, so what moved is obvious.
- Only the part the change touches, about a dozen nodes at most. One pair per affected flow.
- A brand-new flow has only **After**, all of it marked as added.

Legend line: `🟩 added · 🟥 removed (Before only) · 🟨 changed`

## Which diagram

| The change is about | Diagram |
| --- | --- |
| A decision or a routing | `flowchart TD` |
| The order of calls or messages | `sequenceDiagram` |
| Module structure or dependencies | `flowchart LR` |

## Colors

In flowcharts, declare only the classes the diagram uses and color the edges by their index (counted from 0 in the order they are written):

```text
classDef added fill:#dafbe1,stroke:#1a7f37,color:#0f3d1e
classDef removed fill:#ffebe9,stroke:#cf222e,stroke-dasharray:5 5,color:#82071e
classDef changed fill:#fff8c5,stroke:#9a6700,color:#4d2d00
linkStyle 0 stroke:#1a7f37,stroke-width:2px
```

Sequence diagrams have no classes: wrap the messages in `rect rgb(218, 251, 225)` for added, `rect rgb(255, 235, 233)` for removed and `rect rgb(255, 248, 197)` for changed.

## Example

The order handler now ignores a message it already processed, instead of applying it twice.

🟩 added · 🟥 removed (Before only) · 🟨 changed

**Before**

```mermaid
sequenceDiagram
  participant B as Broker
  participant H as OrderPaidHandler
  participant D as Orders table
  B->>H: OrderPaid (v3)
  H->>D: apply payment
  rect rgb(255, 235, 233)
    B->>H: OrderPaid (v3) redelivered
    H->>D: apply payment again
  end
```

**After**

```mermaid
sequenceDiagram
  participant B as Broker
  participant H as OrderPaidHandler
  participant D as Orders table
  B->>H: OrderPaid (v3)
  rect rgb(218, 251, 225)
    H->>D: stored version < 3?
    D-->>H: yes
  end
  H->>D: apply payment, version = 3
  rect rgb(218, 251, 225)
    B->>H: OrderPaid (v3) redelivered
    H->>D: stored version < 3?
    D-->>H: no, skip
  end
```

## Checks

- Quote a label that contains parentheses, slashes or colons: `A{"Paid? (GET /orders/:id)"}`.
- Render the diagrams before publishing when the project already has a Mermaid renderer; never install one on the fly with `npx -y`, which skips the project's dependency rules.
- After creating or editing the pull request, open it and check that every diagram renders.
