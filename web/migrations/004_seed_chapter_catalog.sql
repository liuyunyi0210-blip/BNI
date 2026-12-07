-- 公開型錄種子：名片欄（無電話／信箱）。已存在同名同分會則略過。
insert into members (name, chapter, role, company, industry, chain, have, want, phone, email, notes, active)
select '張煜霖', '大展', '', '', '外牆蜘蛛人', '', '外牆防水、漏水修繕、磁磚修補、外牆清洗、矽利康更新、油漆翻新與高空維修，免搭鷹架施工', '', '', '', '大展白金分會會員簡介20261001', true
where not exists (
  select 1 from members m
  where m.active = true and lower(m.name) = lower('張煜霖') and lower(m.chapter) = lower('大展')
);
insert into members (name, chapter, role, company, industry, chain, have, want, phone, email, notes, active)
select '吳東欣', '大展', '會員委員會', '沐筑室內裝修設計有限公司', '室內設計', '', '老屋整修、新成屋設計施工與規劃，實踐大學推廣教育室內設計課程講師', '', '', '', '大展白金分會會員簡介20261001', true
where not exists (
  select 1 from members m
  where m.active = true and lower(m.name) = lower('吳東欣') and lower(m.chapter) = lower('大展')
);
insert into members (name, chapter, role, company, industry, chain, have, want, phone, email, notes, active)
select '古乙仙', '大展', '成長協調', '全方位專業環保有限公司', '環保清潔', '', '拆除、清運、清潔；合法清運車隊，火災後清潔與無塵室清潔', '', '', '', '大展白金分會會員簡介20261001', true
where not exists (
  select 1 from members m
  where m.active = true and lower(m.name) = lower('古乙仙') and lower(m.chapter) = lower('大展')
);
insert into members (name, chapter, role, company, industry, chain, have, want, phone, email, notes, active)
select '楊智凱', '大展', '', '宜展營造工程有限公司', '營造業', '', '危老重建、使照取得；廠房規劃設計與施工一條龍', '', '', '', '大展白金分會會員簡介20261001', true
where not exists (
  select 1 from members m
  where m.active = true and lower(m.name) = lower('楊智凱') and lower(m.chapter) = lower('大展')
);
insert into members (name, chapter, role, company, industry, chain, have, want, phone, email, notes, active)
select '連雀伶', '大展', '', '騰芸空調工程有限公司', '冷氣空調', '', '各大品牌冷氣安裝、深層清洗與維修；服務家樂福與全國電子等', '', '', '', '大展白金分會會員簡介20261001', true
where not exists (
  select 1 from members m
  where m.active = true and lower(m.name) = lower('連雀伶') and lower(m.chapter) = lower('大展')
);
insert into members (name, chapter, role, company, industry, chain, have, want, phone, email, notes, active)
select '王世豪', '大展', '', '聿建室內裝修', '居家木工', '', '乙級證照，居家基礎到複雜木工結構與客製裝潢', '', '', '', '大展白金分會會員簡介20261001', true
where not exists (
  select 1 from members m
  where m.active = true and lower(m.name) = lower('王世豪') and lower(m.chapter) = lower('大展')
);
insert into members (name, chapter, role, company, industry, chain, have, want, phone, email, notes, active)
select '黃志明', '大展', '', '立得工程行', '水電工程', '', '甲級證照，工廠／商辦／居家水電規劃安裝維護、老屋管線汰換與電力系統', '', '', '', '大展白金分會會員簡介20261001', true
where not exists (
  select 1 from members m
  where m.active = true and lower(m.name) = lower('黃志明') and lower(m.chapter) = lower('大展')
);
insert into members (name, chapter, role, company, industry, chain, have, want, phone, email, notes, active)
select '張逸群', '大展', '會員委員會', '聯邦地政士事務所', '地政士', '', '產權登記、房地貸款、繼承與贈與財產規劃', '', '', '', '大展白金分會會員簡介20261001', true
where not exists (
  select 1 from members m
  where m.active = true and lower(m.name) = lower('張逸群') and lower(m.chapter) = lower('大展')
);
insert into members (name, chapter, role, company, industry, chain, have, want, phone, email, notes, active)
select '劉耀元', '大展', '', '衛信環境維護有限公司', '病媒防治', '', '消毒、除蟲、滅鼠與防疫滅菌專業規劃施工', '', '', '', '大展白金分會會員簡介20261001', true
where not exists (
  select 1 from members m
  where m.active = true and lower(m.name) = lower('劉耀元') and lower(m.chapter) = lower('大展')
);
insert into members (name, chapter, role, company, industry, chain, have, want, phone, email, notes, active)
select '周宏南', '大展', '會員委員會、導師團隊', '宏麗企業社', '家庭淨化科技', '', '淨水器與空氣清淨機販售安裝維修，售後滿意保證', '', '', '', '大展白金分會會員簡介20261001', true
where not exists (
  select 1 from members m
  where m.active = true and lower(m.name) = lower('周宏南') and lower(m.chapter) = lower('大展')
);
insert into members (name, chapter, role, company, industry, chain, have, want, phone, email, notes, active)
select '劉韋旱', '大展', '行政組長', 'YSE億昇企業社', '防水工程', '', '持防水證照，從診斷到施工一站式防漏解決方案', '', '', '', '大展白金分會會員簡介20261001', true
where not exists (
  select 1 from members m
  where m.active = true and lower(m.name) = lower('劉韋旱') and lower(m.chapter) = lower('大展')
);
insert into members (name, chapter, role, company, industry, chain, have, want, phone, email, notes, active)
select '吳家翰', '大展', '活動協調', '睿森建材有限公司', '窗簾壁紙', '', '窗簾與壁紙規劃施工，居家與商業空間整體搭配', '', '', '', '大展白金分會會員簡介20261001', true
where not exists (
  select 1 from members m
  where m.active = true and lower(m.name) = lower('吳家翰') and lower(m.chapter) = lower('大展')
);
insert into members (name, chapter, role, company, industry, chain, have, want, phone, email, notes, active)
select '陳廣豪', '大展', '會員委員會', '廣翼工程行', '泥作工程', '', '各類型泥作服務，家族經營超過三十年', '', '', '', '大展白金分會會員簡介20261001', true
where not exists (
  select 1 from members m
  where m.active = true and lower(m.name) = lower('陳廣豪') and lower(m.chapter) = lower('大展')
);
insert into members (name, chapter, role, company, industry, chain, have, want, phone, email, notes, active)
select '廖文藝', '大展', '主席', '宏億室內裝修工程有限公司', '商空木工', '', '商業空間、專櫃、餐廳、辦公室與展場木作；自有廠房預製組裝', '', '', '', '大展白金分會會員簡介20261001', true
where not exists (
  select 1 from members m
  where m.active = true and lower(m.name) = lower('廖文藝') and lower(m.chapter) = lower('大展')
);
insert into members (name, chapter, role, company, industry, chain, have, want, phone, email, notes, active)
select '張忠豪', '大展', '會員委員會', '窩的家租售有限公司', '包租代管', '', '專業房客篩選與全委代管，穩定收租', '', '', '', '大展白金分會會員簡介20261001', true
where not exists (
  select 1 from members m
  where m.active = true and lower(m.name) = lower('張忠豪') and lower(m.chapter) = lower('大展')
);
insert into members (name, chapter, role, company, industry, chain, have, want, phone, email, notes, active)
select '許清祥', '大展', '行政組長', '', '油漆工程', '', '住宅店面商辦室內外油漆、牆面翻新與特殊漆施工', '', '', '', '大展白金分會會員簡介20261001', true
where not exists (
  select 1 from members m
  where m.active = true and lower(m.name) = lower('許清祥') and lower(m.chapter) = lower('大展')
);
insert into members (name, chapter, role, company, industry, chain, have, want, phone, email, notes, active)
select '阮欣', '大展', '', '伴月設計室內裝修有限公司', '商空設計', '', '精準適配設計並導入 BIM，依生活動線客製空間', '', '', '', '大展白金分會會員簡介20261001', true
where not exists (
  select 1 from members m
  where m.active = true and lower(m.name) = lower('阮欣') and lower(m.chapter) = lower('大展')
);
insert into members (name, chapter, role, company, industry, chain, have, want, phone, email, notes, active)
select '林俊宇', '大展', '接待協調', '俊順汽車', '汽車維修', '', '一對一預約制 VIP 汽車維修與長期保養', '', '', '', '大展白金分會會員簡介20261001', true
where not exists (
  select 1 from members m
  where m.active = true and lower(m.name) = lower('林俊宇') and lower(m.chapter) = lower('大展')
);
insert into members (name, chapter, role, company, industry, chain, have, want, phone, email, notes, active)
select '張偉玉', '大展', '', '羅拉科技股份有限公司', '電路板設計與生產', '', 'PCB 設計與製造，服務鴻海、廣達、台大、交大等', '', '', '', '大展白金分會會員簡介20261001', true
where not exists (
  select 1 from members m
  where m.active = true and lower(m.name) = lower('張偉玉') and lower(m.chapter) = lower('大展')
);
insert into members (name, chapter, role, company, industry, chain, have, want, phone, email, notes, active)
select '呂奕賢', '大展', '', '匯利國際商務法律事務所', '商業律師', '', '契約草擬審查、法律顧問、訴訟糾紛與不動產／商業案件', '', '', '', '大展白金分會會員簡介20261001', true
where not exists (
  select 1 from members m
  where m.active = true and lower(m.name) = lower('呂奕賢') and lower(m.chapter) = lower('大展')
);
insert into members (name, chapter, role, company, industry, chain, have, want, phone, email, notes, active)
select '黃偉釗', '大展', '', '良善車隊', '商務接駁', '', '進口車與特斯拉機場接送、企業接駁、包車與無障礙接送', '', '', '', '大展白金分會會員簡介20261001', true
where not exists (
  select 1 from members m
  where m.active = true and lower(m.name) = lower('黃偉釗') and lower(m.chapter) = lower('大展')
);
insert into members (name, chapter, role, company, industry, chain, have, want, phone, email, notes, active)
select '王瑞蕙', '大展', '', '眾順記帳報稅事務所', '記帳報稅', '', '記帳報稅、與會計師合作財稅簽證、公司行號設立變更', '', '', '', '大展白金分會會員簡介20261001', true
where not exists (
  select 1 from members m
  where m.active = true and lower(m.name) = lower('王瑞蕙') and lower(m.chapter) = lower('大展')
);
insert into members (name, chapter, role, company, industry, chain, have, want, phone, email, notes, active)
select '林慧翎', '大展', '副主席', '熙利國際資訊(股)公司', '企業管理系統', '', '系統開發、客戶管理與 POS，服務全家、泰山等', '', '', '', '大展白金分會會員簡介20261001', true
where not exists (
  select 1 from members m
  where m.active = true and lower(m.name) = lower('林慧翎') and lower(m.chapter) = lower('大展')
);
insert into members (name, chapter, role, company, industry, chain, have, want, phone, email, notes, active)
select '邱金鈴', '大展', '導師團隊', '中信房屋', '不動產買賣與租賃', '', '不動產買賣租賃，樹林冠軍團隊', '', '', '', '大展白金分會會員簡介20261001', true
where not exists (
  select 1 from members m
  where m.active = true and lower(m.name) = lower('邱金鈴') and lower(m.chapter) = lower('大展')
);
insert into members (name, chapter, role, company, industry, chain, have, want, phone, email, notes, active)
select '葉紀昀', '大展', '會員委員會、導師團隊、行政組長', '磊山保險經紀人', '理財保險', '', '代理多家保險公司，理財型／分紅／投資型保單與風險規劃', '', '', '', '大展白金分會會員簡介20261001', true
where not exists (
  select 1 from members m
  where m.active = true and lower(m.name) = lower('葉紀昀') and lower(m.chapter) = lower('大展')
);
insert into members (name, chapter, role, company, industry, chain, have, want, phone, email, notes, active)
select '鄭乃慈', '大展', '導師團隊、行政組長', '恒源金融集團', '國際理財諮詢', '', '信託、財富管理、投資理財、家族傳承與家族辦公室', '', '', '', '大展白金分會會員簡介20261001', true
where not exists (
  select 1 from members m
  where m.active = true and lower(m.name) = lower('鄭乃慈') and lower(m.chapter) = lower('大展')
);
insert into members (name, chapter, role, company, industry, chain, have, want, phone, email, notes, active)
select '楊子靚', '大展', '行政組長', '新安東京產險', '產險業', '', '產險、車險、住宅火險、公共責任與意外險', '', '', '', '大展白金分會會員簡介20261001', true
where not exists (
  select 1 from members m
  where m.active = true and lower(m.name) = lower('楊子靚') and lower(m.chapter) = lower('大展')
);
insert into members (name, chapter, role, company, industry, chain, have, want, phone, email, notes, active)
select '林聖嵐', '大展', '會員委員會', '錠嵂保險經紀人', '人壽保險', '', '代理多家壽險商品，退休規劃與資產傳承', '', '', '', '大展白金分會會員簡介20261001', true
where not exists (
  select 1 from members m
  where m.active = true and lower(m.name) = lower('林聖嵐') and lower(m.chapter) = lower('大展')
);
insert into members (name, chapter, role, company, industry, chain, have, want, phone, email, notes, active)
select '蔡依蓮', '大展', '行政組長', '', '租賃融資', '', '個人／企業貸款與房屋土地農地工業地融資，中小企業資金週轉', '', '', '', '大展白金分會會員簡介20261001', true
where not exists (
  select 1 from members m
  where m.active = true and lower(m.name) = lower('蔡依蓮') and lower(m.chapter) = lower('大展')
);
insert into members (name, chapter, role, company, industry, chain, have, want, phone, email, notes, active)
select '羅濟棠', '大展', '', '傑威資訊服務有限公司', '微軟雲服務', '', '企業郵件、線上會議、雲端儲存、資安加密、Copilot 與電子簽章', '', '', '', '大展白金分會會員簡介20261001', true
where not exists (
  select 1 from members m
  where m.active = true and lower(m.name) = lower('羅濟棠') and lower(m.chapter) = lower('大展')
);
insert into members (name, chapter, role, company, industry, chain, have, want, phone, email, notes, active)
select '嚴伯超', '大展', '導師團隊', '知行文傳有限公司', '命理業', '', '紫微八字、奇門遁甲與相法，科學健康的命理諮詢', '', '', '', '大展白金分會會員簡介20261001', true
where not exists (
  select 1 from members m
  where m.active = true and lower(m.name) = lower('嚴伯超') and lower(m.chapter) = lower('大展')
);
insert into members (name, chapter, role, company, industry, chain, have, want, phone, email, notes, active)
select '葉禎', '大展', '', '鉅諾生技', '外泌體生技', '', '外泌體結合妝品與保健品，肌膚修護到寵物照護', '', '', '', '大展白金分會會員簡介20261001', true
where not exists (
  select 1 from members m
  where m.active = true and lower(m.name) = lower('葉禎') and lower(m.chapter) = lower('大展')
);
insert into members (name, chapter, role, company, industry, chain, have, want, phone, email, notes, active)
select '周延', '大展', '會員委員會、導師團隊', '嘉洋國際企業社', '營養保健食品', '', '免費健康諮詢與客製化營養調理、健康管理', '', '', '', '大展白金分會會員簡介20261001', true
where not exists (
  select 1 from members m
  where m.active = true and lower(m.name) = lower('周延') and lower(m.chapter) = lower('大展')
);
insert into members (name, chapter, role, company, industry, chain, have, want, phone, email, notes, active)
select '余淑英', '大展', '', '和和生命事業有限公司', '生命產業', '', '生命禮儀與相關服務，家族三代傳承', '', '', '', '大展白金分會會員簡介20261001', true
where not exists (
  select 1 from members m
  where m.active = true and lower(m.name) = lower('余淑英') and lower(m.chapter) = lower('大展')
);
insert into members (name, chapter, role, company, industry, chain, have, want, phone, email, notes, active)
select '邱從甯', '大展', '會員委員會、導師團隊', '美商萊威公司', '光波能量器材', '', '美國專利光波貼片，協助身體修復再生', '', '', '', '大展白金分會會員簡介20261001', true
where not exists (
  select 1 from members m
  where m.active = true and lower(m.name) = lower('邱從甯') and lower(m.chapter) = lower('大展')
);
insert into members (name, chapter, role, company, industry, chain, have, want, phone, email, notes, active)
select '呂昀宣', '大展', '會員委員會', '晨諾創意有限公司', '賣展場設計', '', '平面視覺結合賣場／展場微裝技法，提升展示效益', '', '', '', '大展白金分會會員簡介20261001', true
where not exists (
  select 1 from members m
  where m.active = true and lower(m.name) = lower('呂昀宣') and lower(m.chapter) = lower('大展')
);
insert into members (name, chapter, role, company, industry, chain, have, want, phone, email, notes, active)
select '艾薇', '大展', '導師團隊、會員委員會', '麥帕蒂主持樂團', '主持樂團', '', '婚禮與各類活動主持及樂團演出', '', '', '', '大展白金分會會員簡介20261001', true
where not exists (
  select 1 from members m
  where m.active = true and lower(m.name) = lower('艾薇') and lower(m.chapter) = lower('大展')
);
insert into members (name, chapter, role, company, industry, chain, have, want, phone, email, notes, active)
select '黃美鳳', '大展', '', '試媒體行銷', '網紅部落客媒合', '', '口碑行銷與網紅／部落客／直播主媒合，協助品牌開箱與信任轉換', '', '', '', '大展白金分會會員簡介20261001', true
where not exists (
  select 1 from members m
  where m.active = true and lower(m.name) = lower('黃美鳳') and lower(m.chapter) = lower('大展')
);
insert into members (name, chapter, role, company, industry, chain, have, want, phone, email, notes, active)
select '蔡忠彬', '大展', '導師協調', 'M Studio攝影工作室', '人像攝影', '', '形象照、工商活動、菜單、婚禮、新生兒與壽宴紀錄', '', '', '', '大展白金分會會員簡介20261001', true
where not exists (
  select 1 from members m
  where m.active = true and lower(m.name) = lower('蔡忠彬') and lower(m.chapter) = lower('大展')
);
insert into members (name, chapter, role, company, industry, chain, have, want, phone, email, notes, active)
select '鄭啟宏', '大展', '', '麥酷設計所有限公司', '平面設計', '', '品牌與平面整合設計，強化視覺競爭力', '', '', '', '大展白金分會會員簡介20261001', true
where not exists (
  select 1 from members m
  where m.active = true and lower(m.name) = lower('鄭啟宏') and lower(m.chapter) = lower('大展')
);
insert into members (name, chapter, role, company, industry, chain, have, want, phone, email, notes, active)
select '孫靜宜', '大展', '', '尼希米花園', '花店業', '', '花籃蘭花盆栽花束設計、售後與全球遞送', '', '', '', '大展白金分會會員簡介20261001', true
where not exists (
  select 1 from members m
  where m.active = true and lower(m.name) = lower('孫靜宜') and lower(m.chapter) = lower('大展')
);
insert into members (name, chapter, role, company, industry, chain, have, want, phone, email, notes, active)
select '陳俞甄', '大展', '', '麥田數位影像有限公司', '輸出印刷', '', '造型陳列、複合板材展場輸出與龍探吉專利組裝系統', '', '', '', '大展白金分會會員簡介20261001', true
where not exists (
  select 1 from members m
  where m.active = true and lower(m.name) = lower('陳俞甄') and lower(m.chapter) = lower('大展')
);
insert into members (name, chapter, role, company, industry, chain, have, want, phone, email, notes, active)
select '陳京佑', '大展', '', '印研所有限公司', '平面印刷', '', '名片、DM、海報、型錄與企業宣傳品印刷', '', '', '', '大展白金分會會員簡介20261001', true
where not exists (
  select 1 from members m
  where m.active = true and lower(m.name) = lower('陳京佑') and lower(m.chapter) = lower('大展')
);
insert into members (name, chapter, role, company, industry, chain, have, want, phone, email, notes, active)
select '曾瀚儀', '大展', '行政組長', '創造國際股份有限公司', '商品通路運營', '', '通路開發、商品上架、銷售管理與市場拓展', '', '', '', '大展白金分會會員簡介20261001', true
where not exists (
  select 1 from members m
  where m.active = true and lower(m.name) = lower('曾瀚儀') and lower(m.chapter) = lower('大展')
);
insert into members (name, chapter, role, company, industry, chain, have, want, phone, email, notes, active)
select '劉韋成', '大展', '秘書財務', '漁健客有限公司', '冷凍海鮮', '', '日本北海道干貝昆布等冷凍海鮮批發零售', '', '', '', '大展白金分會會員簡介20261001', true
where not exists (
  select 1 from members m
  where m.active = true and lower(m.name) = lower('劉韋成') and lower(m.chapter) = lower('大展')
);
insert into members (name, chapter, role, company, industry, chain, have, want, phone, email, notes, active)
select '張曉萍', '大展', '會員委員會', '金德老爹雲南辣椒醬', '雲南風味美食', '', '五十年雲南辣椒醬，商用與個人皆宜', '', '', '', '大展白金分會會員簡介20261001', true
where not exists (
  select 1 from members m
  where m.active = true and lower(m.name) = lower('張曉萍') and lower(m.chapter) = lower('大展')
);
insert into members (name, chapter, role, company, industry, chain, have, want, phone, email, notes, active)
select '邱立杰', '大展', '', '杰興茶行', '茶葉業', '', '南投鹿谷至阿里山梨山大禹嶺高山茶評選與銷售', '', '', '', '大展白金分會會員簡介20261001', true
where not exists (
  select 1 from members m
  where m.active = true and lower(m.name) = lower('邱立杰') and lower(m.chapter) = lower('大展')
);
insert into members (name, chapter, role, company, industry, chain, have, want, phone, email, notes, active)
select '簡剛民', '大展', '', '亞企食材科技(股)公司', '日式料理', '', '日本餐飲食材、即食外送與冷鏈健康飲食平台', '', '', '', '大展白金分會會員簡介20261001', true
where not exists (
  select 1 from members m
  where m.active = true and lower(m.name) = lower('簡剛民') and lower(m.chapter) = lower('大展')
);
insert into members (name, chapter, role, company, industry, chain, have, want, phone, email, notes, active)
select '謝富貴', '大展', '', '富有愛有限公司', '辣木產品', '', '辣木產品研發推廣與營養補充', '', '', '', '大展白金分會會員簡介20261001', true
where not exists (
  select 1 from members m
  where m.active = true and lower(m.name) = lower('謝富貴') and lower(m.chapter) = lower('大展')
);
insert into members (name, chapter, role, company, industry, chain, have, want, phone, email, notes, active)
select '呂宜園', '大展', '', '好悠生活', '進口酒業', '', '進口酒品挑選，送禮與餐飲合作', '', '', '', '大展白金分會會員簡介20261001', true
where not exists (
  select 1 from members m
  where m.active = true and lower(m.name) = lower('呂宜園') and lower(m.chapter) = lower('大展')
);
insert into members (name, chapter, role, company, industry, chain, have, want, phone, email, notes, active)
select '李薏萱', '大展', '資訊整合', '桔佶坊', '手工點心', '', '天然食材純鮮奶手工點心，無防腐劑香精', '', '', '', '大展白金分會會員簡介20261001', true
where not exists (
  select 1 from members m
  where m.active = true and lower(m.name) = lower('李薏萱') and lower(m.chapter) = lower('大展')
);
insert into members (name, chapter, role, company, industry, chain, have, want, phone, email, notes, active)
select '蔡國鼎', '大展', '教育協調', '騰鼎餐飲(股)公司', '韓式料理', '', '道地韓式料理與宴席餐應', '', '', '', '大展白金分會會員簡介20261001', true
where not exists (
  select 1 from members m
  where m.active = true and lower(m.name) = lower('蔡國鼎') and lower(m.chapter) = lower('大展')
);
insert into members (name, chapter, role, company, industry, chain, have, want, phone, email, notes, active)
select '林歡偉', '大芯', '', '台灣先智專利商標事務所', '商標與專利代理', '', '商標註冊、侵權處理與智財權保護', '', '', '', '', true
where not exists (
  select 1 from members m
  where m.active = true and lower(m.name) = lower('林歡偉') and lower(m.chapter) = lower('大芯')
);
insert into members (name, chapter, role, company, industry, chain, have, want, phone, email, notes, active)
select '葉淨維', '大芯', '', '', '中英文簡報顧問', '', '中英簡報、提案設計與簡報培訓', '', '', '', '', true
where not exists (
  select 1 from members m
  where m.active = true and lower(m.name) = lower('葉淨維') and lower(m.chapter) = lower('大芯')
);
insert into members (name, chapter, role, company, industry, chain, have, want, phone, email, notes, active)
select '彭國書', '大芯', '', '大尹法律事務所', '訴訟律師', '', '商事與個人法律', '', '', '', '', true
where not exists (
  select 1 from members m
  where m.active = true and lower(m.name) = lower('彭國書') and lower(m.chapter) = lower('大芯')
);
insert into members (name, chapter, role, company, industry, chain, have, want, phone, email, notes, active)
select '葉意嘉', '大芯', '', '訶亞資訊有限公司', '事務機設備', '', '事務機、影印機與投影機租賃', '', '', '', '', true
where not exists (
  select 1 from members m
  where m.active = true and lower(m.name) = lower('葉意嘉') and lower(m.chapter) = lower('大芯')
);
insert into members (name, chapter, role, company, industry, chain, have, want, phone, email, notes, active)
select '洪紹惟', '大芯', '', '思想科技有限公司', '地圖資訊系統', '', '地理資訊、圖資與導航', '', '', '', '', true
where not exists (
  select 1 from members m
  where m.active = true and lower(m.name) = lower('洪紹惟') and lower(m.chapter) = lower('大芯')
);
insert into members (name, chapter, role, company, industry, chain, have, want, phone, email, notes, active)
select '劉昀易', '大芯', '', '發財爺科技', '企業資訊系統', '', '企業資訊系統、AI 工具與流程自動化', '', '', '', '', true
where not exists (
  select 1 from members m
  where m.active = true and lower(m.name) = lower('劉昀易') and lower(m.chapter) = lower('大芯')
);
insert into members (name, chapter, role, company, industry, chain, have, want, phone, email, notes, active)
select '李美玲', '大芯', '', '東方創新不動產有限公司', '房屋理財顧問', '', '房屋買賣與資產配置', '', '', '', '', true
where not exists (
  select 1 from members m
  where m.active = true and lower(m.name) = lower('李美玲') and lower(m.chapter) = lower('大芯')
);
insert into members (name, chapter, role, company, industry, chain, have, want, phone, email, notes, active)
select '吳育傑', '大芯', '', '宸暐企業有限公司', '人力仲介', '', '企業徵才與營造人力', '', '', '', '', true
where not exists (
  select 1 from members m
  where m.active = true and lower(m.name) = lower('吳育傑') and lower(m.chapter) = lower('大芯')
);
insert into members (name, chapter, role, company, industry, chain, have, want, phone, email, notes, active)
select '賴百珊', '大芯', '', '磊山保險經紀人股份有限公司', '人身保險', '', '人身保險與壽險規劃', '', '', '', '', true
where not exists (
  select 1 from members m
  where m.active = true and lower(m.name) = lower('賴百珊') and lower(m.chapter) = lower('大芯')
);
insert into members (name, chapter, role, company, industry, chain, have, want, phone, email, notes, active)
select '劉柏儀', '大芯', '', '沐設計有限公司', '居家室內設計', '', '居家空間設計與整修', '', '', '', '', true
where not exists (
  select 1 from members m
  where m.active = true and lower(m.name) = lower('劉柏儀') and lower(m.chapter) = lower('大芯')
);
insert into members (name, chapter, role, company, industry, chain, have, want, phone, email, notes, active)
select '黃雯馨', '大芯', '', '南山人壽保險股份有限公司', '產物保險', '', '產物保險', '', '', '', '', true
where not exists (
  select 1 from members m
  where m.active = true and lower(m.name) = lower('黃雯馨') and lower(m.chapter) = lower('大芯')
);
insert into members (name, chapter, role, company, industry, chain, have, want, phone, email, notes, active)
select '彭國益', '大芯', '', '台新國際商業銀行', '銀行貸款（個人貸款）', '', '個人信貸、房貸與企業融資', '', '', '', '', true
where not exists (
  select 1 from members m
  where m.active = true and lower(m.name) = lower('彭國益') and lower(m.chapter) = lower('大芯')
);
insert into members (name, chapter, role, company, industry, chain, have, want, phone, email, notes, active)
select '曹淇峰', '大芯', '', '峰潮企業有限公司', '包租代管', '', '包租代管與房屋租賃', '', '', '', '', true
where not exists (
  select 1 from members m
  where m.active = true and lower(m.name) = lower('曹淇峰') and lower(m.chapter) = lower('大芯')
);
insert into members (name, chapter, role, company, industry, chain, have, want, phone, email, notes, active)
select '劉帥志', '大芯', '', '飛鳥流企劃有限公司', '台日交流顧問', '', '台日商務交流', '', '', '', '', true
where not exists (
  select 1 from members m
  where m.active = true and lower(m.name) = lower('劉帥志') and lower(m.chapter) = lower('大芯')
);
insert into members (name, chapter, role, company, industry, chain, have, want, phone, email, notes, active)
select '劉上豪', '大芯', '', '賀米亞設計工作室', '廣告設計', '', '品牌視覺、活動與文宣設計', '', '', '', '', true
where not exists (
  select 1 from members m
  where m.active = true and lower(m.name) = lower('劉上豪') and lower(m.chapter) = lower('大芯')
);
insert into members (name, chapter, role, company, industry, chain, have, want, phone, email, notes, active)
select '吳璜', '大芯', '', '亦象室內裝修設計有限公司', '商業空間設計', '', '商業空間、老屋翻新與豪宅', '', '', '', '', true
where not exists (
  select 1 from members m
  where m.active = true and lower(m.name) = lower('吳璜') and lower(m.chapter) = lower('大芯')
);
insert into members (name, chapter, role, company, industry, chain, have, want, phone, email, notes, active)
select '鄭喬安', '大芯', '', '粒線體大健康團隊', '體態管理保健品', '', '體態管理與保健品', '', '', '', '', true
where not exists (
  select 1 from members m
  where m.active = true and lower(m.name) = lower('鄭喬安') and lower(m.chapter) = lower('大芯')
);
insert into members (name, chapter, role, company, industry, chain, have, want, phone, email, notes, active)
select '陳馨麗', '大芯', '', '李九英麻油老舖', '麻油苦茶油', '', '麻油與苦茶油', '', '', '', '', true
where not exists (
  select 1 from members m
  where m.active = true and lower(m.name) = lower('陳馨麗') and lower(m.chapter) = lower('大芯')
);
insert into members (name, chapter, role, company, industry, chain, have, want, phone, email, notes, active)
select '許宸維', '大芯', '', '康見國際股份有限公司', '心血管健康管理', '', '心血管健康管理', '', '', '', '', true
where not exists (
  select 1 from members m
  where m.active = true and lower(m.name) = lower('許宸維') and lower(m.chapter) = lower('大芯')
);
insert into members (name, chapter, role, company, industry, chain, have, want, phone, email, notes, active)
select '李旺穎', '大芯', '', '順辰實業有限公司', '等滲透營養補充', '', '等滲透營養補充', '', '', '', '', true
where not exists (
  select 1 from members m
  where m.active = true and lower(m.name) = lower('李旺穎') and lower(m.chapter) = lower('大芯')
);
insert into members (name, chapter, role, company, industry, chain, have, want, phone, email, notes, active)
select '陳婕玲', '大芯', '', '龍巖股份有限公司', '生命禮儀', '', '生命禮儀與生前契約', '', '', '', '', true
where not exists (
  select 1 from members m
  where m.active = true and lower(m.name) = lower('陳婕玲') and lower(m.chapter) = lower('大芯')
);
insert into members (name, chapter, role, company, industry, chain, have, want, phone, email, notes, active)
select '王律中', '大芯', '', '易其佳實業有限公司', '人像攝影', '', '人像、全家福與商業活動紀錄', '', '', '', '', true
where not exists (
  select 1 from members m
  where m.active = true and lower(m.name) = lower('王律中') and lower(m.chapter) = lower('大芯')
);
insert into members (name, chapter, role, company, industry, chain, have, want, phone, email, notes, active)
select '鄭宇杰', '大芯', '', '晨希花坊', '花藝設計', '', '中西式與歐式花藝', '', '', '', '', true
where not exists (
  select 1 from members m
  where m.active = true and lower(m.name) = lower('鄭宇杰') and lower(m.chapter) = lower('大芯')
);
insert into members (name, chapter, role, company, industry, chain, have, want, phone, email, notes, active)
select '陳懿雯', '大芯', '', '桔佶坊', '手工餅乾', '', '手工餅乾', '', '', '', '', true
where not exists (
  select 1 from members m
  where m.active = true and lower(m.name) = lower('陳懿雯') and lower(m.chapter) = lower('大芯')
);
insert into members (name, chapter, role, company, industry, chain, have, want, phone, email, notes, active)
select '羅啟仁', '大芯', '', '查理的工作室', '商業攝影', '', '商品與形象攝影', '', '', '', '', true
where not exists (
  select 1 from members m
  where m.active = true and lower(m.name) = lower('羅啟仁') and lower(m.chapter) = lower('大芯')
);
insert into members (name, chapter, role, company, industry, chain, have, want, phone, email, notes, active)
select '劉庭宇', '大芯', '', '赤牛哥汕頭火鍋', '火鍋餐飲', '', '汕頭火鍋', '', '', '', '', true
where not exists (
  select 1 from members m
  where m.active = true and lower(m.name) = lower('劉庭宇') and lower(m.chapter) = lower('大芯')
);
insert into members (name, chapter, role, company, industry, chain, have, want, phone, email, notes, active)
select '張瑪琍', '大芯', '董事顧問', '', '董事顧問', '', '分會董事顧問', '', '', '', '', true
where not exists (
  select 1 from members m
  where m.active = true and lower(m.name) = lower('張瑪琍') and lower(m.chapter) = lower('大芯')
);
insert into members (name, chapter, role, company, industry, chain, have, want, phone, email, notes, active)
select '胡佳瑩', '大芯', '大使', '', '分會大使、主持樂團', '', '分會大使，主持樂團', '', '', '', '', true
where not exists (
  select 1 from members m
  where m.active = true and lower(m.name) = lower('胡佳瑩') and lower(m.chapter) = lower('大芯')
);
