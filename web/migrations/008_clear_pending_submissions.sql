-- UAT：清空卡住的待審，讓訪客可重新送出（正式名單不動）
update member_submissions
set status = 'rejected', reviewed_at = now()
where status = 'pending';
