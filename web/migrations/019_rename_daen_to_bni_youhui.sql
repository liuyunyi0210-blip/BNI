-- 既有「大恩」「大恩分會」改為「BNI友會」。報到鍵一併改成小寫後的新名稱。
update members
set chapter = 'BNI友會'
where chapter in ('大恩', '大恩分會');

update member_submissions
set chapter = 'BNI友會'
where chapter in ('大恩', '大恩分會');

update event_checkins
set chapter_key = 'bni友會'
where chapter_key in ('大恩', '大恩分會');
