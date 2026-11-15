# Deploying Math Academy on a server

For an Ubuntu or Debian VPS with at least 4 GB of RAM and 20 GB of disk.
Everything runs in Docker. Caddy is the only public entry: it serves the site over HTTPS
and gets the certificates by itself.

```
Internet ──443──> Caddy ──> app.…    frontend (nginx) ──/api──> backend ──> postgres
                        ──> auth.…   keycloak ───────────────────────────> postgres
                        ──> files.…  minio (lesson PDFs, videos, images)
```

## 1. Prepare the server

```bash
# Docker and the compose plugin
curl -fsSL https://get.docker.com | sh

# Firewall: SSH, HTTP (certificates) and HTTPS only
ufw allow OpenSSH && ufw allow 80/tcp && ufw allow 443 && ufw --force enable
```

If your provider has its own firewall (in its web panel), open ports 80 and 443 there too.

## 2. Get the code

The repository is private. Create a GitHub token with read access:
GitHub → Settings → Developer settings → Personal access tokens → Fine-grained tokens →
repository `math-academy`, permission *Contents: Read-only*.

```bash
cd /opt
git clone https://github.com/MohamedOUMERTOU/math-academy.git
# username: your GitHub login · password: the token
cd math-academy
```

## 3. Settings (.env)

```bash
cp .env.production.example .env

# the three addresses: app., auth. and files. + the server IP with dashes, on sslip.io
IP=$(curl -s https://ifconfig.me | tr . -) && echo "$IP"
sed -i "s/203-0-113-10/$IP/g" .env

# a different random secret for every CHANGE value
while grep -q '=CHANGE$' .env; do sed -i "0,/=CHANGE$/s//=$(openssl rand -hex 24)/" .env; done

grep -E 'DOMAIN|_URL|PASSWORD' .env   # check
```

Keep a copy of `.env` somewhere safe (a password manager). It holds every password of the site.

**With a real domain later:** create three DNS *A* records (`app`, `auth`, `files`) pointing to the
server IP, replace the sslip.io names in `.env`, and run step 5 again.

## 4. Remove the test accounts (before the first start)

The login realm file contains the demo accounts (`admin` / `Admin123!`, `teacher`, `student`).
Keycloak imports it only on the very first start, so remove them now:

```bash
python3 - <<'EOF'
import json
p = 'keycloak/realm-math-academy.json'
d = json.load(open(p, encoding='utf-8'))
d['users'] = [u for u in d['users'] if u['username'].startswith('service-account')]
json.dump(d, open(p, 'w', encoding='utf-8'), indent=2, ensure_ascii=False)
print('remaining users:', [u['username'] for u in d['users']])
EOF
```

It must print only `service-account-math-academy-backend`, which the backend needs.
(`git pull` will later complain about this change: see section 7.)

## 5. Start

```bash
docker compose -f docker-compose.yml -f docker-compose.prod.yml up -d --build
docker compose -f docker-compose.yml -f docker-compose.prod.yml ps
```

The first build takes 5 to 15 minutes. Wait until every service is *running* or *healthy*,
then open `https://app.<IP-with-dashes>.sslip.io`.

The production profile starts with an empty site: no demo programme, lesson or student.

## 6. Create your administrator account

1. Open `https://auth.<IP-with-dashes>.sslip.io/admin` and log in with `KC_ADMIN_USER` /
   `KC_ADMIN_PASSWORD` from `.env`. (This is the Keycloak console, not the site.)
2. Top left, switch from realm **master** to **math-academy**.
3. **Users → Add user**: username, email, first and last name, *Email verified* on → Create.
4. **Credentials → Set password**: your password, *Temporary* off.
5. **Role mapping → Assign role → Filter by realm roles → ADMIN** → Assign.
6. Log in on the site with this account. Then build the programmes in the admin area, and
   approve teachers when they register and ask for the role.

## 7. Updating the site

```bash
cd /opt/math-academy
git stash            # keeps the change of step 4 aside
git pull
git stash pop
docker compose -f docker-compose.yml -f docker-compose.prod.yml up -d --build
```

Database changes (Flyway migrations) apply by themselves when the backend starts.

## 8. Backups

Everything worth keeping is in the `pgdata` (database) and `miniodata` (files) volumes.

```bash
mkdir -p /opt/backups
cd /opt/math-academy
C="docker compose -f docker-compose.yml -f docker-compose.prod.yml"
$C exec -T postgres pg_dumpall -U mathacademy | gzip > /opt/backups/db-$(date +%F).sql.gz
docker run --rm -v math-academy_miniodata:/data -v /opt/backups:/b alpine tar czf /b/files-$(date +%F).tgz -C /data .
```

Copy `/opt/backups` off the server regularly (another machine or cloud storage).

## 9. Emails (optional)

Password reset and account verification need an SMTP account (Brevo, Gmail with an app password,
your host's mail…). Put its host, port and sender in `.env` (`SMTP_HOST`, `SMTP_PORT`, `SMTP_FROM`).
Then, in the Keycloak console, open **math-academy → Realm settings → Email** to enter the username
and password and send a test email.

## Troubleshooting

| Problem | Check |
|---|---|
| The browser warns the certificate is invalid | Ports 80 and 443 open (server **and** provider firewall)? `docker compose … logs caddy` |
| Login page says *Invalid redirect uri* | `FRONTEND_URL` in `.env` matches the site address exactly (https, no `/` at the end). The realm is imported once: fix it in the Keycloak console → Clients → math-academy-frontend |
| The site loads but every page shows an error | `docker compose … logs backend` |
| Files do not download | `S3_PUBLIC_URL` is the `https://files.…` address |
| The server is slow or services restart | Not enough RAM: `free -h`; 4 GB is the minimum |
