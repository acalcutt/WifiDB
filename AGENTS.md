# AGENTS.md

WifiDB is a PHP web app for the access points Vistumbler and other scanners record: uploads, imports, maps, exports
and an API, on MariaDB, Microsoft SQL Server or PostgreSQL. It ships as a Proxmox LXC template and an update package.
README.md covers installing by hand; docs/ covers the rest.

## Layout

- `wifidb/wifidb/` is the web root. `lib/` holds the PHP libraries (`*.inc.php`: `SQL.inc.php` and `dbcore.inc.php`
  for the database, `apiv2.inc.php` for the API, and one file per feature), `smarty/` the Smarty 4 templates,
  `api/` the API endpoints, `admin/`, `opt/`, `graph/` and `import/` the pages. `vendor/` is Composer's: don't edit it.
- `wifidb/tools/` runs outside the web root: `daemon/` (importd, exportd, monitord), `cron/`, and `utilites/`.
- `wifidb/sql/migrations/{mysql,pgsql,sqlsrv}/NNNN_name.sql` are the database changes. `wifidb/blank_db.*` are the
  starting schemas.
- `tests/Unit/` and `tests/Templates/` are PHPUnit; `tests/js/` is `node --test`.
- `proxmox/` builds the template, its first boot, the updater (`wifidb-update`), and the template tests
  (`test-*.inc.sh`, run by `test-template.sh`). `docs/` has one page per feature.

## Building and testing

PHP isn't installed on the Windows dev machine; run PHP in a container (Docker in WSL), for example `php:8.2-cli`.

```bash
composer install                          # fills wifidb/wifidb/vendor
wifidb/wifidb/vendor/bin/phpunit          # unit tests and a compile of every Smarty template
node --test tests/js/*.test.js
```

CI also runs `php -l` on every PHP file on PHP 8.2, 8.3, 8.4 and 8.5, and fails on any deprecation notice: write PHP
that is valid on 8.2 and clean on 8.5. The template build and boot test (`proxmox/test-template.sh`) need Docker and
take a while; leave them to CI unless the change is in `proxmox/`.

## Things to know

- **Three databases.** Every query must work on MariaDB, SQL Server and PostgreSQL; where the SQL differs, the code
  has a branch per database. PostgreSQL folds unquoted names to lower case, so a pgsql branch double-quotes every
  mixed-case column (`"GPS_ID"`, `"ModDate"`). `wifidb/tools/utilites/pg_check_case.py` checks this.
- **A schema change is a new migration,** with the next number, in all three of `mysql/`, `pgsql/` and `sqlsrv/`. A
  migration only adds (servers on the older version keep running during an update), and a released one is never
  edited.
- **Vistumbler opens links into WifiDB** (the signal graph at `api/wifi/`, with `?SSID=&Mac=...&Sig=` and unencoded
  values). Those URLs must keep working.
- Settings: `lib/config.inc.php` and the tools' `daemon.config.inc.php` start from their `.example` files, and a new
  key goes in the example file too. A few can be changed from the site instead (docs/site-settings.md).

## Conventions

- One change per commit. Never push; the maintainer pushes and releases.
- Don't edit `VERSION` or move CHANGELOG.md sections; the bump pipeline does that. Add a line for each user-visible
  change under `## master` in CHANGELOG.md. A change with a migration names it, as in "Migration `0017_import_run`".
- Comments in code are one short line; the reasoning goes in docs/. Docs say what to do, plainly, without defending
  obvious choices.
- No real hostnames, IP addresses, tokens or server names in the repo.
