# Security

## Reporting a vulnerability

Please do not open a public issue. Use
[private vulnerability reporting](https://github.com/xjghnxhlh/Vigie/security/advisories/new) instead, with the
version, the steps to reproduce and the impact. If the form is not available, open an issue that only asks for
a private contact, without any detail.

Only the latest release receives fixes.

## Recommended setup

- Never forward port `9443` on your router. Use a VPN to reach Vigie from outside.
- Compare the certificate fingerprint on the first connection, and again if the client says it has changed.
- Turn on two-factor authentication in **Settings → Access to Vigie**.
- Check the SHA-256 of the files you download against the release notes.
