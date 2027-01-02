// A backup older than a week is due again.
export const isBackupDue = (user) =>
  !user?.last_backup_download_date || Date.now() - new Date(user.last_backup_download_date) > 7 * 24 * 3600 * 1000;
