#!/usr/bin/env bash
# Ejecutar con la cuenta propietaria en Cloud Shell. No crea claves de cuenta de servicio.
set -euo pipefail
project=es-el-tintorro
number=29255875733
pool=tintorro-gh-hosting
service="$pool@$project.iam.gserviceaccount.com"
repo=1485951139
owner=263682332
workflow=davidhinojogarcia-commits/ES-El-Tintorro/.github/workflows/publicar-firebase.yml@refs/heads/main
condition="assertion.repository_id=='$repo' && assertion.repository_owner_id=='$owner' && assertion.ref=='refs/heads/main' && assertion.workflow_ref=='$workflow' && assertion.event_name=='workflow_dispatch'"
g=(gcloud --project="$project" --quiet)
[[ $("${g[@]}" projects describe "$project" --format='value(projectNumber)') == "$number" ]]
"${g[@]}" services enable iam.googleapis.com iamcredentials.googleapis.com sts.googleapis.com
if ! "${g[@]}" iam service-accounts describe "$service" >/dev/null 2>&1; then
  "${g[@]}" iam service-accounts create "$pool" --display-name='GitHub Hosting El Tintorro'
fi
pools=(iam workload-identity-pools)
if ! "${g[@]}" "${pools[@]}" describe "$pool" --location=global >/dev/null 2>&1; then
  "${g[@]}" "${pools[@]}" create "$pool" --location=global --display-name='El Tintorro Hosting'
fi
provider=("${pools[@]}" providers)
# Un segundo proveedor en este pool podría emitir el mismo atributo.
names=$("${g[@]}" "${provider[@]}" list --workload-identity-pool="$pool" --location=global --format='value(name.basename())')
if [[ -n "$names" && "$names" != github ]]; then echo 'El pool ya tiene otros proveedores. Revisa IAM.' >&2; exit 1; fi
options=(github --location=global --workload-identity-pool="$pool" --issuer-uri=https://token.actions.githubusercontent.com --attribute-mapping='google.subject=assertion.sub,attribute.repository_id=assertion.repository_id' --attribute-condition="$condition")
if [[ -z "$names" ]]; then
  "${g[@]}" "${provider[@]}" create-oidc "${options[@]}"
else
  "${g[@]}" "${provider[@]}" update-oidc "${options[@]}"
fi
for role in roles/firebasehosting.admin roles/serviceusage.apiKeysViewer; do
  "${g[@]}" projects add-iam-policy-binding "$project" --member="serviceAccount:$service" --role="$role" --condition=None >/dev/null
done
"${g[@]}" iam service-accounts add-iam-policy-binding "$service" --role=roles/iam.workloadIdentityUser \
  --member="principalSet://iam.googleapis.com/projects/$number/locations/global/workloadIdentityPools/$pool/attribute.repository_id/$repo" >/dev/null
echo 'Permisos configurados. Ejecuta Publicar en Firebase Hosting sobre main en GitHub Actions.'
