# GITAM Entrepreneurs Club

Run the public website and its single-admin dashboard on one server. This standalone edition uses the HTML, browser JavaScript, styles, images, fonts, content fields and publishing rules from the deployed club project. A Node.js server handles sign-in, uploads, forms and storage locally. No ChatGPT login, hosting account, API key, npm installation or separate database server is required.

## Try it on your computer

Use Node.js 24. From the extracted gitam-club folder, run the following commands.

```bash
node --version
node setup.mjs
node server.mjs
```

Save the generated password when setup prints it. Open [the homepage](http://localhost:3080), [team directory](http://localhost:3080/#team) or [club office](http://localhost:3080/admin). Use the exact hostname shown by the server. Stop with Ctrl+C.

The site starts with the bundled example events and an empty team directory. Replace example events before opening registration. Registration and recruitment use external forms. The club office collects contact messages and pitches in its Inbox. It does not send emails or collect payments itself.

## Move content from the hosted club site

1. While the old site is still online, open its [club office](https://gitam-entrepreneurs-club-vizag.plushfoal256.chatgpt.site/admin) in the owner account. Choose **Backup & restore → Download backup**. The JSON includes drafts and unsaved edits. Keep it private.
2. Copy that JSON to the new server, outside the public directory. Stop the self-hosted server. In the extracted folder, substitute the real filename below.

```bash
node import.mjs /path/to/club-content.json
node server.mjs
```

3. Check **/admin/preview** for drafts, then open **/#team** for the public view. The import writes the backup's saved visibility settings directly. Check the new site before pointing your domain to it. Only one **Publish drafts** button appears under **Teams & members**. A draft stays private until published. A future publish time uses IST. Members appear once both the team and the member are public.

The importer fetches only referenced /media/ images from the original hostname, using their IDs. It never sends your JSON or password there. Those image URLs must still be accessible. A missing or invalid image cancels the import. To import offline, put each referenced image in a folder with its exact media ID as filename, without an extension, then add `--media-dir=/path/to/images`. For example, the file for /media/UUID must be named UUID. The dashboard's JSON restore alone does not fetch files.

The importer refuses to replace existing content unless you add `--replace`. Back up your data first. Inbox messages, analytics, unused uploads and login details from the original service are outside the dashboard export. Later changes on the original website will not sync.

## Ubuntu VPS with systemd and Caddy

Use one of the two hosting options. The systemd example assumes Node.js 24 at /usr/bin/node and an existing Caddy installation. Check the executable first. If Node is elsewhere, adjust ExecStart and the setup commands to a system-wide path accessible to the service user.

```bash
/usr/bin/node --version
# From the directory containing the ZIP, on a fresh installation
sudo useradd --system --home-dir /opt/gitam-club --shell /usr/sbin/nologin gitam-club
sudo unzip GITAM-Entrepreneurs-Club.zip -d /opt
cd /opt/gitam-club
sudo install -d -m 700 -o gitam-club -g gitam-club data
sudo cp .env.example .env
sudoedit /opt/gitam-club/.env
```

In .env change SITE_URL to your public HTTPS domain and enable TRUST_PROXY only when using the supplied proxy configuration. Keep Node bound to loopback.

```dotenv
SITE_URL=https://club.example.com
PORT=3080
HOST=127.0.0.1
TRUST_PROXY=1
```

```bash
sudo -u gitam-club /usr/bin/node setup.mjs
# Optional migration before first start. Copy your JSON into data/ with restricted access.
# sudo install -o gitam-club -g gitam-club -m 600 /path/to/club-content.json data/import.json
# sudo -u gitam-club /usr/bin/node import.mjs data/import.json
sudo install -m 644 gitam-club.service /etc/systemd/system/
sudo systemctl daemon-reload
sudo systemctl enable --now gitam-club
sudo systemctl status gitam-club
curl -I http://127.0.0.1:3080/
```

Point the domain's DNS to the VPS. Allow inbound TCP ports 80 and 443 for Caddy. Leave 3080 private. Add the block from **Caddyfile.example** to your existing /etc/caddy/Caddyfile, replacing club.example.com with your domain. Keep your other sites intact. The X-Real-IP line lets this app limit sign-in attempts and form spam by client IP when TRUST_PROXY=1.

```bash
sudo caddy validate --config /etc/caddy/Caddyfile
sudo systemctl reload caddy
```

Visit your HTTPS domain and /admin. If a form or login returns HTTP 403, compare SITE_URL with the exact browser origin, including the scheme and port, then restart the service. Inspect logs with `sudo journalctl -u gitam-club -n 80`.

## Alternative with Podman Compose or Docker Compose

From the extracted folder, copy .env.example to .env and set SITE_URL as above. Keep the default for a local trial. Compose maps the web port to loopback. Use the same Caddy block for a public site. Run all Compose commands as the same user and from the same project directory.

```bash
podman-compose build
podman-compose run --rm club node setup.mjs
# Optional migration before starting. Copy the backup into the current folder as club-content.json first.
# podman-compose run --rm -v "$PWD/club-content.json:/tmp/club.json:ro,Z" club node import.mjs /tmp/club.json
podman-compose up -d
podman-compose logs club
```

With Docker use `docker compose` in place of `podman-compose`. The persistent named volume club_data holds everything at /app/data. Never remove this volume during a normal upgrade. If rootless Podman reports a volume permission error, initialize ownership once with `podman-compose run --rm --user 0 club chown node:node /app/data`, then rerun setup as the default user.

## Backups and access

- The native data directory contains club.sqlite with content, images, messages and visit counts, plus admin.json with the password hash. Keep this directory private. Copy the entire directory while the service is stopped. Restore it with the service stopped and preserve ownership. For Compose, back up the entire named volume instead.
- To reset a lost password, stop the service, run `node setup.mjs --reset` as the same service user in the project directory, save the new password and restart. Admin sessions expire after eight hours or a restart. Use one server process with persistent storage.
- The dashboard backup is convenient for content edits. It is insufficient for disaster recovery. Uploaded images are public to anyone with their image URL, including images used in drafts. Only upload files intended for publication.
- The setup command prints the generated password once. Keep it out of logs and source control. No credentials ship with this package.

## Source and tests

| Path | Purpose |
|---|---|
| views/club.html, public/app.js, public/style.css | Public pages and event details |
| views/office.html, public/office.js, public/office.css | Dashboard, editor, media previews and publication controls |
| lib/fields.json, lib/seed.json | Editor fields and starter content |
| lib/club.mjs | Validation, date filtering and draft rules |
| server.mjs, lib/ | HTTP routing, sessions, SQLite, images and API endpoints |
| setup.mjs, import.mjs | Admin setup and content transfer |
| test/club.test.mjs | Local HTTP integration tests using a temporary database |

Run `node --test test/club.test.mjs` on Node.js 24. Tests start a temporary loopback server, use temporary credentials and simulate the image migration locally. They never contact the live site.

Based on the club project's deployed revision 0067437bb06e078dcca2826f25401204de8e47e7. Font and third-party license notices are under public/.
