# Commit messages

Every commit, and every pull request title that becomes one, follows [Conventional Commits 1.0.0](https://www.conventionalcommits.org/en/v1.0.0/):

```text
type(scope)!: summary
```

- Every message has a `type`. The `(scope)` and the `!` are optional.
- `scope` names the area touched (`api`, `orders`, `ci`…). When the repository limits the scopes, use one of them.
- `!` marks a breaking change. The body then ends with a `BREAKING CHANGE:` footer that says what a consumer has to do.

The type also sets how the next version grows, as release-please reads it: a breaking change is a major, a `feat` a minor, and a `fix`, `perf` or `revert` a patch. The other types make no release and no changelog line. CI can check the format of pull request titles.

## Types

Choose the most precise type. Use `perf` and not `refactor` for speed, `ci` and not `build` for pipeline files, and `build` and not `feat` for the build itself.

| Type | When |
| --- | --- |
| `feat` | New behavior for whoever uses the code. |
| `fix` | Wrong behavior corrected. |
| `perf` | Faster or lighter, same behavior. |
| `refactor` | Code reorganized, same behavior. |
| `test` | Tests added or corrected, no production change. |
| `docs` | Documentation that people read. A text that an agent reads or runs (a skill, a rule, a hook, a prompt) is a `feat` or a `fix`. |
| `style` | Formatting only (whitespace, ordering); not visual design. |
| `build` | Build system, packaging or build tools. A dependency update that reaches consumers is a `fix(deps)`. |
| `ci` | Pipeline configuration and scripts. |
| `chore` | Anything else that touches neither production code nor tests. |
| `revert` | Undoes an earlier commit. |

## Summary

- Imperative mood, as if completing "this commit will…": `add`, not `added` or `adds`.
- Starts in lowercase and has no final period.
- Says what changes for the reader, not which files moved.

## Body

Optional. It tells why the change is necessary, in the imperative mood. The diff already shows what changed.

## Examples

```text
feat(orders): accept partial refunds
fix(bus): skip a message whose version is not newer than the stored one
perf(reports): stream the export instead of loading it in memory
ci: run the tests on pull requests to main
fix(deps): bump the HTTP client to 9.0.4
feat(api)!: remove the v1 orders endpoint
```

Not like this:

```text
Updated stuff                    # no type, vague, past tense
fix: Fixed the handler.          # past tense, capital letter, final period
refactor: make export faster     # a speed change is perf
```
