// 백엔드 ContactSchema, ContactAttachment(admin/mail)와 필드명이 같아야 한다.
export type ContactAttachment = {
  file_name: string;
  content_type: string;
  data_base64: string;
};

export type ContactMessage = {
  reply_email: string;
  message: string;
  attachments: ContactAttachment[];
};

export const CONTACT_EMAIL = "dowadream@najomdowa.com";
export const MAX_ATTACHMENTS = 3;
export const MAX_ATTACHMENT_BYTES = 3 * 1024 * 1024; // 첨부 합계 (백엔드와 같은 한도)
export const IMAGE_ACCEPT = ".png,.jpg,.jpeg,.gif,.webp";
export const FILE_ACCEPT = ".pdf,.txt,.doc,.docx,.hwp,.hwpx";

// 백엔드 /send-email의 SendEmailSchema, SendEmailResponse(admin/mail)와 필드명이 같아야 한다.
export type SendEmailRequest = {
  to: string;
  subject: string;
  message: string;
};

export type SendEmailResponse = {
  sent: boolean;
  email_id: string | null;
};
