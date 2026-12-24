export const documentCategories = ['Lab result', 'Prescription', 'Imaging', 'Clinical note', 'Other'] as const;
export const maxDocumentBytes = 4 * 1024 * 1024;
export const documentTypes = {
  pdf: 'application/pdf', jpg: 'image/jpeg', jpeg: 'image/jpeg', png: 'image/png',
};

export function documentType(name: string) {
  const extension = name.toLowerCase().match(/^.+\.(pdf|jpe?g|png)$/)?.[1];
  return extension && documentTypes[extension as keyof typeof documentTypes];
}

export interface PatientDocument {
  id: string;
  name: string;
  category: string;
  bytes: number;
  uploadedBy: string;
  createdAt: string;
}
