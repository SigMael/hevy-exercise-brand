# Exercise Brand for Hevy (working title)

Gyms do not have the same machines. A leg curl on one brand does not load like a leg curl on
another, so many Hevy users create one custom exercise per machine: "Leg Curl (Technogym)",
"Leg Curl Matrix", "Leg Curl (Cybex)"... Their history for one movement ends up split across
several exercises, most of them without the right muscles, thumbnail or equipment.

This project shows how Hevy could let the brand be a choice on the exercise instead of a copy
of it, using the user's own data, read-only:

1. **Find the duplicates.** Read the user's exercises, recognise the brand in each title however
   it was written, and group the copies of one movement.
2. **One exercise page per movement, the machine picked on it.** A machine selector on the
   exercise; last time, best set and session count for the machine chosen; the heaviest set of
   each session over time, one line per machine, since loads are not comparable from one brand to
   another; the history filtered by machine.
3. **While logging.** A preview of the set table where "previous" comes from the last session
   on the machine chosen, not from another brand's machine.
4. **The user's brands.** Each brand keeps one colour everywhere (tags, machine picker, chart,
   history); a second machine of the same brand is drawn dashed. Users correct the brand of any
   exercise, teach the spellings they use, and create the brands the app does not know, helped
   by suggestions: words that come back in brackets or at the end of several custom titles and
   never in Hevy's built-in exercise titles.

5. **Machine setup and one-side sets.** The exercise page keeps how each machine is set up
   (seat, back rest, pads...), and the user marks sets done on one side (each side, left,
   right): those get their own last, best, "previous" and chart, and the left/right balance.
   Hevy records neither.

Nothing is ever written to the user's Hevy account: it is a proposal of the feature, shown on
real data.

Built for the [Hevy Labs](https://www.hevyapp.com/labs/rules/) contest, *Best Utility*
category. It is a separate project from [Muscle Map for Hevy](https://github.com/SigMael/hevy-muscle-map).

## What the Hevy API allows

See [docs/design.md](docs/design.md). In short: exercise templates can be read but not edited,
and they have no brand field, so the brand is read from the titles users already wrote.

## Layout

- `crates/brand-engine`: brand detection in titles and grouping of duplicates (pure Rust, no I/O).
- `crates/brand-api`: HTTP API (axum): Hevy OAuth, `GET /api/duplicates` and
  `GET /api/groups/{key}/history` (one movement, machine by machine), `/api/brands` and
  `/api/exercises/{id}/brand` (the user's brands, colours and corrections). Runs on AWS Lambda,
  or as a plain server locally.
- `web`: Angular front.
- `infra`: AWS CDK in Java: CloudFront, S3, Lambda, DynamoDB, SSM, a budget alert.
- `data/brands.toml`: brand catalog and the ways each brand is written.

## Run it locally

The OAuth app on developers.hevy.com needs `http://localhost:4200/auth/callback` among its
redirect URIs.

```sh
# API on :8080; secrets come from your password manager, never from a file in the repository.
HEVY_CLIENT_ID=... HEVY_CLIENT_SECRET=... \
HEVY_REDIRECT_URI=http://localhost:4200/auth/callback \
COOKIE_KEY=$(openssl rand -hex 64) SECURE_COOKIES=false \
cargo run -p brand-api

# Front on :4200, /api and /auth passed on to the API.
cd web && npm install && npm start
```

## Deploy

Once, from AWS CloudShell: `infra/scripts/bootstrap-ci.sh` creates the role GitHub Actions deploys
with and puts the settings in SSM. Then add the `AWS_DEPLOY_ROLE_ARN` and `OWNER_EMAIL`
repository secrets: every push to `main` deploys. Until then the deploy workflow skips itself.

## Checks

```sh
cargo fmt --check
cargo clippy --all-targets -- -D warnings
cargo test
(cd web && npx prettier --check src && npm test -- --watch=false && npm run build)
(cd infra && ./gradlew build)
```

Tests only use made-up exercise titles: no Hevy account data is ever committed.
