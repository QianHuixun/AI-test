export async function fetchDatasets() {
  return requestJson("/api/datasets")
}

export async function fetchDatasetItems(datasetId) {
  return requestJson(`/api/datasets/${datasetId}/items`)
}

export async function importDataset({ fileName, rawJson, items }) {
  return requestJson("/api/datasets/import", {
    method: "POST",
    body: JSON.stringify({ fileName, rawJson, items })
  })
}

export async function updateAnnotation({ datasetId, responseId, annotation }) {
  return requestJson(`/api/annotation-items/${encodeURIComponent(responseId)}`, {
    method: "PATCH",
    body: JSON.stringify({ datasetId, annotation })
  })
}

export async function recordExport({ datasetId, exportType, itemCount, annotatedCount, fileName }) {
  return requestJson(`/api/datasets/${datasetId}/exports`, {
    method: "POST",
    body: JSON.stringify({ exportType, itemCount, annotatedCount, fileName })
  })
}

async function requestJson(path, options = {}) {
  const response = await fetch(path, {
    headers: {
      "Content-Type": "application/json",
      ...(options.headers || {})
    },
    ...options
  })

  if (!response.ok) {
    const payload = await response.json().catch(() => ({}))
    throw new Error(payload.error || `Request failed: ${response.status}`)
  }

  return response.json()
}
