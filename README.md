# Automation Mastery Badge

`Automation Mastery Badge` is a Rundeck UI plugin packaged as a deployable JAR. It adds a per-user mastery badge to Rundeck dashboards, supports LinkedIn certification handoff, supports X sharing, and lets users minimize or dismiss the badge until they progress again.

## Features

- Dynamic mastery score based on Rundeck execution and job data
- Level classification from `L1 Beginner` through `L5 Automation Champion`
- Tier classification from `Bronze` through `Diamond`
- User-specific scoring based on the logged-in Rundeck user
- LinkedIn `Licenses & certifications` handoff
- X post/share action
- Minimize and dismiss behavior persisted per user in browser-local storage
- `Mastery Level` menu entry to reopen the full card on demand

## Screenshots

Expanded badge on the project dashboard:

![Expanded badge](docs/screenshots/dashboard-expanded.png)

Minimized floating medallion:

![Minimized medallion](docs/screenshots/dashboard-minimized.png)

Menu reopen entry:

![Menu reopen entry](docs/screenshots/menu-mastery-level.png)

## Score Formula

```text
score =
(executions * 0.4) +
(successRate * 0.2) +
(jobsCreated * 0.2) +
(complexWorkflows * 0.1) +
(sharedJobs * 0.1)
```

`successRate` is stored as a percentage before the multiplier is applied.

## Build

Use Java 11 and run:

```bash
./gradlew build
```

The plugin artifact is generated at:

```bash
build/libs/automation-mastery-plugin-1.0.jar
```

## Installation

```bash
cp build/libs/automation-mastery-plugin-1.0.jar /var/lib/rundeck/libext
systemctl restart rundeckd
```

After restart the badge is available on Rundeck dashboard pages and can also be reopened from the `Mastery Level` item in the top-right system menu.

## Notes

- No database schema changes are required.
- All scoring is calculated dynamically from Rundeck API data.
- The plugin does not modify Rundeck core UI files.
- The visible badge/certification is user-level, not project-branded.
- Badge visibility state is browser-local per user by design.
