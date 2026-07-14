import React from 'react';
import { AlertCircle } from 'lucide-react';
import './Modal.css';

const ConfirmationDialog = ({
  title = 'Confirm Action',
  message = 'Are you sure?',
  confirmText = 'Confirm',
  cancelText = 'Cancel',
  isDangerous = false,
  onConfirm,
  onCancel,
}) => {
  return (
    <div className="confirmation-dialog" onClick={onCancel}>
      <div className="confirmation-content" onClick={(e) => e.stopPropagation()}>
        <div className="flex items-start gap-3 mb-4">
          {isDangerous && (
            <AlertCircle className="w-6 h-6 text-red-600 flex-shrink-0 mt-0.5" />
          )}
          <div>
            <h2 className="confirmation-title">{title}</h2>
            <p className="confirmation-message">{message}</p>
          </div>
        </div>

        <div className="confirmation-buttons">
          <button onClick={onCancel} className="btn btn-secondary-large">
            {cancelText}
          </button>
          <button
            onClick={onConfirm}
            className={isDangerous ? 'btn btn-danger-large' : 'btn btn-primary-large'}
          >
            {confirmText}
          </button>
        </div>
      </div>
    </div>
  );
};

export default ConfirmationDialog;