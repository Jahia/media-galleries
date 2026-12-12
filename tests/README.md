# media-galleries: end-to-end tests

These tests start Jahia and the module in Docker and drive them with Cypress. Each spec creates
its own test site, adds a page whose area holds media-galleries components, publishes it, and
reads the live page as an unauthenticated visitor.

Run the shell commands in this file in bash or zsh. The fish shell does not support `export` and
`source` in these forms.

## Prerequisites

- Docker and the `docker-compose` command. CI uses a wrapper that calls `docker compose`. Create
  the same wrapper if you have only the Compose plugin.
- Node.js 22 and `npx`. CI and the test image use Node 22.
- Free host ports 8080 and 8000 (Jahia HTTP and the JPDA debug port). Both ports bind to 127.0.0.1.
- A Jahia EE license. Save it as `/tmp/license.xml`, or set `JAHIA_LICENSE` to its base64 value in `.env`.
- The module jar. Run `mvn clean install` at the repository root first.
- The harness dependencies. Run the install command in [Yarn](#yarn) in `tests/` first.
- Network access to `https://devtools.jahia.com`. The provisioning manifest installs modules from it.

## Configuration

The scripts read `tests/.env` when the file exists. Otherwise they read `tests/.env.example`.
Create `.env` only to override a value. Write `NAME=value` lines, start each line in column 1, and
write no comments: the `@jahia/cypress` scripts read the same file with a different parser.

| Variable | Use |
|---|---|
| `JAHIA_IMAGE` | Jahia image |
| `TESTS_IMAGE` | Test image that `ci.build.sh` builds |
| `JAHIA_URL` | Jahia URL for Cypress. Use `http://localhost:8080` for a host run |
| `SUPER_USER_PASSWORD` | Password of `root`. For tests only |
| `JAHIA_LICENSE` | Base64 of `license.xml`. When empty, the scripts read `/tmp/license.xml` |
| `MODULE_ID` | Module that the scripts check after provisioning |
| `MANIFEST` | Provisioning manifest |

The harness scripts use the `@jahia/cypress` version that `package.json` lists in
`devDependencies`. They read it from `tests/node_modules` and do not download it. If the installed
version differs, or `node_modules` is missing, the scripts stop with an error.

## Run the suite in Docker (as CI does)

```bash
mvn clean install                                   # at the repository root
cd tests
YARN_IGNORE_PATH=1 CYPRESS_INSTALL_BINARY=0 npx --yes yarn@1.22.22 install --frozen-lockfile
./ci.build.sh                                       # build the test image and stage the module jar
./ci.startup.sh                                     # start Jahia and Cypress, provision, run the specs
docker cp cypress:/home/jahians/results ./results   # copy the reports, screenshots and videos
source ./set-env.sh && docker-compose down          # stop the containers
```

- `ci.build.sh` removes `artifacts/`. It copies `../target/*-SNAPSHOT.jar` into `artifacts/`.
- The test image contains the specs and the jar. Run `ci.build.sh` again after each change under
  `tests/` and after each new module build.
- `./ci.startup.sh notests` starts Jahia only.

## Run against a local Jahia

```bash
mvn clean install                                   # at the repository root
cd tests
YARN_IGNORE_PATH=1 CYPRESS_INSTALL_BINARY=0 npx --yes yarn@1.22.22 install --frozen-lockfile
./node_modules/.bin/cypress install                 # first time only: the Cypress binary for this computer
./ci.startup.sh notests                             # optional: start Jahia in Docker
rm -rf artifacts && mkdir artifacts
cp ../target/media-galleries-*-SNAPSHOT.jar artifacts/
JAHIA_URL=http://localhost:8080 ./env.run.sh        # provision Jahia, install the jar, run the specs once
```

To open the interactive runner, run `JAHIA_URL=http://localhost:8080 ./env.debug.sh`. It needs a
desktop session.

## Spec areas

The specs are in `cypress/e2e/`. The helpers in `cypress/utils/site.ts` create the test site, add a
page whose `pagecontent` area holds the components, publish it, and read the live page as a guest.

| Spec | Checks |
|---|---|
| `01-gallery-rendering` | A video gallery renders its title, its richtext banner, and a frame and a thumbnail for a YouTube, a Vimeo and a Wistia video. An image gallery renders its title and banner. A video heading renders its title, its richtext caption and its external link |

`guestPage` parses the live page with `DOMParser` and runs none of its scripts, so an assertion
reads the markup that the module wrote. The test sites use the `bootstrap5-templates-starter`
template set, which `assets/provisioning.yml` installs with its dependencies: the starter page
template renders the `pagecontent` area of a page.

## Results

Everything goes to `results/` (in the container: `/home/jahians/results`): Mochawesome JSON in
`reports/`, JUnit XML in `xml_reports/`, and the screenshots and videos of failed tests only.
`env.run.sh` writes the marker file `test_success` or `test_failure`. CI reads it.

## Continuous integration

`.github/workflows/e2e.yml` (workflow name `CI`) runs on pull requests to `master`, on pushes to
`master` and on a manual start. It lints and type-checks the specs, builds the module, and runs the
suite when the organisation secret `JAHIA_LICENSE_8X_FULL` is shared with the repository. Without
the secret, the `e2e` job shows as skipped, not as passed.

## Yarn

The lock file is Yarn Classic (v1). Use Yarn 1.22.22. Run this command in `tests/` before you run
any harness script, and after each change of `package.json` or `yarn.lock`:

```bash
YARN_IGNORE_PATH=1 CYPRESS_INSTALL_BINARY=0 npx --yes yarn@1.22.22 install --frozen-lockfile
```

The `env.run.sh` and `env.debug.sh` scripts call `yarn` by name: make sure that the `yarn` command
on your PATH is Yarn Classic 1.22.x. If a tool manager such as mise maps `yarn` to Yarn 4, install
Yarn 1.22.22 with `npm i -g yarn@1.22.22 --prefix <folder>` and run `node <folder>/lib/node_modules/yarn/bin/yarn.js`.
