/**
 * Google Drive folder sync (prepared, not active). When GOOGLE_DRIVE_FOLDER_ID
 * and GOOGLE_SERVICE_ACCOUNT_JSON are set, a scheduled function will:
 *   1. list files in the folder (Drive API files.list, q = "'<folder>' in parents and trashed = false")
 *   2. compare each file's md5Checksum / modifiedTime with knowledge_documents.drive_file_id
 *   3. export Google Docs/Slides/Sheets to DOCX/PPTX/XLSX, download other supported files
 *   4. create or reindex the document (source_type 'drive'), always as pending approval
 * Files removed from the folder are soft-deleted. Nothing from Drive is retrievable until approved.
 */
export interface DriveFile {
  id: string;
  name: string;
  mimeType: string;
  modifiedTime: string;
  md5Checksum?: string;
}

export interface DriveSource {
  list(folderId: string): Promise<DriveFile[]>;
  download(file: DriveFile): Promise<{ bytes: Uint8Array; filename: string; mimeType: string }>;
}

export const DRIVE_EXPORTS: Record<string, { mimeType: string; ext: string }> = {
  'application/vnd.google-apps.document': { mimeType: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document', ext: 'docx' },
  'application/vnd.google-apps.presentation': { mimeType: 'application/vnd.openxmlformats-officedocument.presentationml.presentation', ext: 'pptx' },
  'application/vnd.google-apps.spreadsheet': { mimeType: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet', ext: 'xlsx' },
};

export function driveConfigured(env: Record<string, string | undefined> = process.env): boolean {
  return Boolean(env.GOOGLE_DRIVE_FOLDER_ID && env.GOOGLE_SERVICE_ACCOUNT_JSON);
}
