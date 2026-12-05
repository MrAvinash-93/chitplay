/**
 * ChitPlay Modal Confirmation Dialog
 * Replaces ugly browser native confirm() with sleek frosted glass game dialogs
 */
export function showChitPlayConfirm({
  title = 'Are you sure?',
  text = '',
  icon = '⚠️',
  confirmText = 'Confirm',
  cancelText = 'Cancel',
  danger = false
}) {
  return new Promise((resolve) => {
    const sheet = document.createElement('div');
    sheet.className = 'hub-sheet chitplay-confirm-sheet';
    sheet.setAttribute('role', 'dialog');
    sheet.setAttribute('aria-modal', 'true');
    sheet.style.zIndex = '999999';

    const box = document.createElement('div');
    box.className = 'hub-sheet__box chitplay-confirm-box';

    const iconEl = document.createElement('span');
    iconEl.className = 'chitplay-confirm-icon';
    iconEl.textContent = icon;

    const titleEl = document.createElement('strong');
    titleEl.className = 'chitplay-confirm-title';
    titleEl.textContent = title;

    const textEl = document.createElement('p');
    textEl.className = 'chitplay-confirm-text';
    textEl.textContent = text;

    const row = document.createElement('div');
    row.className = 'chitplay-confirm-actions';

    const cancelBtn = document.createElement('button');
    cancelBtn.type = 'button';
    cancelBtn.className = 'chitplay-confirm-btn chitplay-confirm-btn--cancel';
    cancelBtn.textContent = cancelText;

    const okBtn = document.createElement('button');
    okBtn.type = 'button';
    okBtn.className = `chitplay-confirm-btn chitplay-confirm-btn--ok${danger ? ' danger' : ''}`;
    okBtn.textContent = confirmText;

    const close = (result) => {
      sheet.remove();
      resolve(result);
    };

    cancelBtn.onclick = () => close(false);
    okBtn.onclick = () => close(true);
    sheet.onclick = (e) => { if (e.target === sheet) close(false); };

    row.append(cancelBtn, okBtn);
    box.append(iconEl, titleEl, textEl, row);
    sheet.append(box);
    document.body.append(sheet);
  });
}
