# CI/CD for InnovaTax (perry-tax-pro)

Workflow: `.github/workflows/perry-tax-pro.yml`.

| When | What runs |
| --- | --- |
| Every pull request touching `apps/perry-tax-pro/` | Lint, unit tests, production build, Firestore rules tests and integration tests on the emulators |
| Every merge to `master` | The same checks, then **production deploy**: Cloud Run (`gcloud run deploy --source`), Firebase Hosting (pinned rewrite to the new revision), smoke test |
| Manual (Actions → InnovaTax CI/CD → Run workflow) | Same as a merge |

A deploy never starts if a check fails. Deploys run one at a time. The Cloud Run
service keeps its environment variables and secrets: the pipeline only ships new code.

**Not automated on purpose:** Firestore/Storage rules. The snippets in `firebase/` are
merged by hand into the active SYGEPEC rules (see `firebase/README.md`). When a PR
changes a snippet, deploy the rules **before** merging it.

## One-time setup (≈10 minutes, Google Cloud Shell)

GitHub signs in to Google Cloud with Workload Identity Federation: no service-account
JSON key is stored anywhere, and only this repository can use the identity.

```bash
PROJECT_ID=sygepec-v4
PROJECT_NUMBER=$(gcloud projects describe $PROJECT_ID --format='value(projectNumber)')
REPO=nosby2007/sygepec-v4
SA=github-deployer@$PROJECT_ID.iam.gserviceaccount.com
RUNTIME_SA=perry-tax-pro-runtime@$PROJECT_ID.iam.gserviceaccount.com

gcloud services enable iamcredentials.googleapis.com sts.googleapis.com cloudbuild.googleapis.com \
  artifactregistry.googleapis.com run.googleapis.com firebasehosting.googleapis.com --project $PROJECT_ID

# 1. The deploy identity
gcloud iam service-accounts create github-deployer --display-name "GitHub Actions deployer" --project $PROJECT_ID
for role in roles/run.admin roles/cloudbuild.builds.editor roles/artifactregistry.admin \
            roles/storage.admin roles/firebasehosting.admin roles/serviceusage.serviceUsageConsumer roles/viewer; do
  gcloud projects add-iam-policy-binding $PROJECT_ID --member "serviceAccount:$SA" --role $role --condition=None
done
# Cloud Run deploys "as" the runtime identity; Cloud Build uses the default compute identity.
gcloud iam service-accounts add-iam-policy-binding $RUNTIME_SA --member "serviceAccount:$SA" --role roles/iam.serviceAccountUser --project $PROJECT_ID
gcloud iam service-accounts add-iam-policy-binding $PROJECT_NUMBER-compute@developer.gserviceaccount.com \
  --member "serviceAccount:$SA" --role roles/iam.serviceAccountUser --project $PROJECT_ID

# 2. Trust GitHub, for this repository only
gcloud iam workload-identity-pools create github --location global --display-name "GitHub" --project $PROJECT_ID
gcloud iam workload-identity-pools providers create-oidc github-repo --location global --workload-identity-pool github \
  --issuer-uri https://token.actions.githubusercontent.com \
  --attribute-mapping "google.subject=assertion.sub,attribute.repository=assertion.repository,attribute.ref=assertion.ref" \
  --attribute-condition "assertion.repository == '$REPO'" --project $PROJECT_ID
gcloud iam service-accounts add-iam-policy-binding $SA --project $PROJECT_ID --role roles/iam.workloadIdentityUser \
  --member "principalSet://iam.googleapis.com/projects/$PROJECT_NUMBER/locations/global/workloadIdentityPools/github/attribute.repository/$REPO"

echo "GCP_WIF_PROVIDER = projects/$PROJECT_NUMBER/locations/global/workloadIdentityPools/github/providers/github-repo"
echo "GCP_DEPLOY_SA    = $SA"
```

3. In GitHub: **Settings → Secrets and variables → Actions → Variables**, add
   `GCP_WIF_PROVIDER` and `GCP_DEPLOY_SA` with the two values printed above.
4. **Settings → Environments → New environment `production`**. Optional but
   recommended: add yourself as a required reviewer so each deploy waits for one click.
5. **Settings → Branches → master**: require the checks "Lint, unit tests, build" and
   "Firestore rules and integration tests (emulators)" before merging.

Then run the workflow once by hand (Actions → InnovaTax CI/CD → Run workflow) to deploy
what is already on `master`.

## If a deploy fails

- *Repository variables … are not set*: step 3.
- *Permission denied* on Cloud Build, Artifact Registry or `actAs`: re-run step 1.
- Hosting deploy fails but Cloud Run succeeded: the site still serves the previous
  revision (the rewrite is pinned). Re-run the workflow.
- Roll back: Cloud Run → perry-tax-pro → Revisions → send 100% traffic to the previous
  revision, then redeploy Hosting from that commit (Run workflow on that commit).
