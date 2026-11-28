import React, { useRef } from 'react';
import { FiPaperclip, FiX, FiEye } from 'react-icons/fi';

export default function OptionalAttachment({ name, file, savedFile, readOnly, disabled, onChange, onView }) {
  const input = useRef(null);
  if (readOnly) return savedFile ? (
    <div className="optional-attachment">
      <span className="optional-attachment__name">{savedFile.attachment_name}</span>
      <button type="button" disabled={disabled} onClick={onView}><FiEye aria-hidden="true" /> View</button>
    </div>
  ) : null;
  return (
    <div className="optional-attachment">
      <input ref={input} type="file" accept=".pdf,.png,.jpg,.jpeg,.doc,.docx,.xls,.xlsx" aria-label={`Attachment for ${name}`} disabled={disabled}
        onChange={event => {
          onChange(event.target.files[0] || null);
          event.target.value = '';
        }} />
      <button type="button" disabled={disabled} onClick={() => input.current.click()}><FiPaperclip aria-hidden="true" />{file ? 'Replace file' : 'Attach file (optional)'}</button>
      {file ? <><span className="optional-attachment__name">{file.name}</span><button type="button" disabled={disabled} aria-label={`Remove attachment for ${name}`} onClick={() => onChange(null)}><FiX aria-hidden="true" /></button></> : <span className="optional-attachment__hint">PDF, images, Word, Excel · 20 MB</span>}
    </div>
  );
}
