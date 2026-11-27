# Deploying GoIELTS

**Recommended for launch: Render (Singapore)** using the `render.yaml` blueprint in the repo root.
Kubernetes (further down) is for later, when one server is no longer enough.

## A. Render in 7 steps (≈ $50–70 / month)

| Piece | Render service | Plan |
|---|---|---|
| Website + proxy (nginx) | `goielts-web` (web) | Starter |
| Spring Boot API (private) | `goielts-api` (private service) | Standard (2 GB) |
| PostgreSQL 16 + daily backups | `goielts-db` | Basic 1 GB |
| Redis-compatible cache | `goielts-cache` | Starter |

1. **Push the code to GitHub** (private repo).
2. Render → **New → Blueprint** → choose the repo. Render reads `render.yaml`.
3. Fill in the values it asks for:
   - `ADMIN_EMAIL`, `ADMIN_PASSWORD` (12+ characters — the API refuses to start with the dev password)
   - `PUBLIC_BASE_URL` = your address, e.g. `https://goielts.com`
   - Email: create a free [Resend](https://resend.com) account, verify your domain, then
     `MAIL_HOST=smtp.resend.com`, `MAIL_USERNAME=resend`, `MAIL_PASSWORD=<API key>`, `MAIL_FROM=GoIELTS <no-reply@goielts.com>`
   - Optional: `ANTHROPIC_API_KEY` (set a monthly spend limit in the Anthropic console), Google/Facebook keys, bank + SePay keys
   - `VITE_OPERATOR_NAME`, `VITE_CONTACT_EMAIL` for the Terms/Privacy pages
4. **Domain:** in `goielts-web` → Settings → Custom domains, add `goielts.com` and `www.goielts.com`, then add the DNS records Render shows
   (in Cloudflare set them to **DNS only** at first so Render can issue the certificate; you can turn the proxy on afterwards).
5. **Google / Facebook login:** add the redirect URLs `https://goielts.com/login/oauth2/code/google` and `.../facebook`.
6. **SePay webhook:** `https://goielts.com/api/v1/billing/webhook/sepay`, auth type *API Key*, same key as `SEPAY_WEBHOOK_KEY`.
7. **Smoke test** on the live site: sign up → confirm email → take a test → post on the forum → approve it as admin →
   host a live game on a laptop and join from your phone → buy the cheapest plan with a real transfer.

Every push to `main` redeploys. Render keeps the previous version running until the new one is healthy.

### Monitoring (free)
- **UptimeRobot**: check `https://goielts.com/` and `https://goielts.com/api/v1/exams` every 5 minutes.
- **Logs**: Render → goielts-api → Logs. Set up a log stream (Better Stack / Papertrail) if you want search and alerts.

### When you need more than one API instance
Everything is stateless (JWT, Redis cache, Redis rate limits, ShedLock jobs) **except** live games and notification sockets,
which live in the memory of the instance a browser is connected to. Before raising `numInstances`, either
- keep one instance for `/ws` (route `/ws` to a dedicated service), or
- add Redis pub/sub fan-out in `LiveHub.sendToUser` and route games by PIN.

---

## B. Kubernetes (later, at scale)

## 1. Get the domain
- Check if **goielts.com** is free at a registrar (Cloudflare Registrar, Namecheap, Porkbun) and buy it.
- Note: "IELTS" is a trademark of the IELTS Partners (British Council, IDP, Cambridge). Many prep sites use it in their names, but check with a lawyer before you invest heavily in the brand, and never present GoIELTS as official.
- Use **Cloudflare** for DNS (free). It also gives you a CDN and DDoS protection.

## 2. Pick a Kubernetes cluster (close to Vietnam)
Any managed Kubernetes works. Pick the Singapore region for low latency from Vietnam:
- **DigitalOcean Kubernetes** (simplest, cheapest to start), **Google GKE**, or **AWS EKS**.
- Start with 3 nodes of 4 vCPU / 8 GB. Use the provider's managed Postgres and Redis for production.

## 3. Build and push images
```bash
docker build -t ghcr.io/<you>/goielts-backend:0.1.0 backend
docker build -t ghcr.io/<you>/goielts-frontend:0.1.0 frontend
docker push ghcr.io/<you>/goielts-backend:0.1.0
docker push ghcr.io/<you>/goielts-frontend:0.1.0
```
Then set these names and tags in `k8s/overlays/prod/kustomization.yaml`.

## 4. Install the cluster add-ons
```bash
helm repo add ingress-nginx https://kubernetes.github.io/ingress-nginx
helm install ingress-nginx ingress-nginx/ingress-nginx -n ingress-nginx --create-namespace
helm repo add jetstack https://charts.jetstack.io
helm install cert-manager jetstack/cert-manager -n cert-manager --create-namespace --set crds.enabled=true
```
`kubectl -n ingress-nginx get svc` shows the load balancer's **external IP**.

## 5. Point the domain at the cluster
In Cloudflare DNS:
- `A  goielts.com      → <external IP>`
- `A  www.goielts.com  → <external IP>` (or a CNAME to goielts.com)

## 6. HTTPS
Create a Let's Encrypt issuer, then add TLS to `k8s/base/ingress.yaml` (and `ingress-auth.yaml`):
```yaml
metadata:
  annotations:
    cert-manager.io/cluster-issuer: letsencrypt
spec:
  tls:
    - hosts: [goielts.com, www.goielts.com]
      secretName: goielts-tls
```

## 7. Deploy
```bash
kubectl create namespace prephub
kubectl -n prephub create secret generic prephub-secrets \
  --from-literal=DB_PASSWORD=... --from-literal=JWT_SECRET="$(openssl rand -base64 48)" --from-literal=ADMIN_PASSWORD=...
kubectl apply -k k8s/overlays/prod
```
Open https://goielts.com.

## 8. Get found on Google
1. Go to **Google Search Console** → add property `goielts.com` → verify with the DNS TXT record (in Cloudflare).
2. Submit the sitemap: `https://goielts.com/sitemap.xml` (generated from published tests).
3. `robots.txt` already allows public pages and hides private ones (`/attempts`, `/me`).
4. Each test page sets its own title and description. Google renders JavaScript, so the React pages can be indexed. For better rankings later, render the public pages on the server (Next.js) or prerender them.
5. What actually brings search traffic: many good, original tests and articles ("IELTS Reading True/False/Not Given tips", etc.), fast pages, and links from other sites. Expect weeks to months before you rank.

## SEO checklist (launch day)

What the code already does:
- Every public page's HTML contains its own title, description, canonical URL, Facebook/Zalo preview tags and
  schema.org data (Quiz, LearningResource, QAPage, FAQPage, BreadcrumbList), plus the page's real text.
  nginx fills these in from `/__seo/...` (Server-Side Includes); React then takes over as usual.
- Vietnamese landing pages for the main searches: `/luyen-thi-ielts`, `/de-thi-ielts-reading`, `/de-thi-ielts-listening`,
  `/bai-mau-ielts-writing`, `/ielts-speaking`, `/luyen-thi-toeic`, linked from every page's footer.
- `/sitemap.xml` lists every test, task, dictation, guide and approved forum question; `/robots.txt` points to it.

What you do once the domain works:
1. Set `PUBLIC_BASE_URL=https://yourdomain` on the API (used for canonical URLs and the sitemap).
2. Google Search Console → Add property → **Domain** → verify with the TXT record in Cloudflare DNS.
3. Search Console → Sitemaps → submit `https://yourdomain/sitemap.xml`.
4. URL Inspection → test `/` and one test page → "Request indexing".
5. Check https://search.google.com/test/rich-results on a test page and a forum question.
6. Keep publishing: new tests, Writing/Speaking topics and forum answers are what bring search traffic over time.
