# Exercise Brand for Hevy (working title)

Gyms do not have the same machines. A leg curl on one brand does not load like a leg curl on
another, so many Hevy users create one custom exercise per machine: "Leg Curl (Technogym)",
"Leg Curl Matrix", "Leg Curl (Cybex)"... Their history for one movement ends up split across
several exercises, most of them without the right muscles, thumbnail or equipment.

This project lets the brand be a tag on the exercise instead of a copy of it:

1. **Find the duplicates.** Read the user's exercises, recognise the brand in each title however
   it was written, and group the copies of one movement.
2. **One history, coloured by machine.** See the whole progression of a movement, with the last
   load used on each brand, since loads are not comparable from one brand to another.
3. **Brand where you log.** Write the brand and the last load on it into the exercise notes of
   routines, and suggest the brand for each new workout. Nothing is written without the user's
   confirmation.
4. **Optional merge.** Move past workouts onto one exercise (the built-in Hevy one when it
   exists), the brand kept in the exercise notes, after a preview and with a backup.

Built for the [Hevy Labs](https://www.hevyapp.com/labs/rules/) contest, *Best Utility*
category. It is a separate project from [Muscle Map for Hevy](https://github.com/SigMael/hevy-muscle-map).

## What the Hevy API allows

See [docs/design.md](docs/design.md). In short: exercise templates can be read and created but
not edited or deleted, and they have no brand field, so the brand lives in this app and in
exercise notes; workouts and routines can be updated, which makes tagging and merging possible.

## Layout

- `crates/brand-engine`: brand detection in titles and grouping of duplicates (pure Rust, no I/O).
- `crates/brand-api`: HTTP API (axum): Hevy OAuth, `GET /api/duplicates` and
  `GET /api/groups/{key}/history` (one movement, machine by machine). Runs on AWS Lambda,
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
