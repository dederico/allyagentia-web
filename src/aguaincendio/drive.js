const FOLDER = "application/vnd.google-apps.folder";

export class DriveClient {
  constructor(apiKey) { this.apiKey = apiKey; }
  async list(folderId) {
    const files = []; let pageToken = "";
    do {
      const query = new URLSearchParams({ q: `'${String(folderId).replace(/'/g, "\\'")}' in parents and trashed = false`, fields: "nextPageToken,files(id,name,mimeType,md5Checksum,modifiedTime,size)", pageSize: "1000", supportsAllDrives: "true", includeItemsFromAllDrives: "true", key: this.apiKey });
      if (pageToken) query.set("pageToken", pageToken);
      const response = await fetch(`https://www.googleapis.com/drive/v3/files?${query}`);
      if (!response.ok) throw new Error(`Drive list falló (${response.status}): ${await response.text()}`);
      const body = await response.json(); files.push(...(body.files || [])); pageToken = body.nextPageToken || "";
    } while (pageToken);
    return files;
  }
  async download(id) {
    const response = await fetch(`https://www.googleapis.com/drive/v3/files/${encodeURIComponent(id)}?alt=media&key=${encodeURIComponent(this.apiKey)}`);
    if (!response.ok) throw new Error(`Drive download falló (${response.status}).`);
    return Buffer.from(await response.arrayBuffer());
  }
}
export { FOLDER };
