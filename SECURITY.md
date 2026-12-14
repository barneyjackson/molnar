# Security

## Reporting a vulnerability

Report it privately through [GitHub's security advisories](https://github.com/barneyjackson/molnar/security/advisories/new), not in a public issue. You'll get a reply within a week. Fixes go into the latest release; older 0.x versions are not patched.

## What molnar trusts

molnar runs no code from its inputs. Algorithms are built into molnar and picked by name, so a config file or a flag can't make it load a script or a package.

It does read files you point it at:

- the config file given to `molnar batch`, and the folders its `discover` glob matches
- watermark SVGs, which are embedded in the images it writes

It writes only to the `out` folders in your specs and configs. Treat a config from someone else as you would any file that decides where things get written.

Keys that can change an object's prototype (`__proto__`, `constructor`, `prototype`) are refused wherever input becomes an object: flags, config files and specs passed from code.
