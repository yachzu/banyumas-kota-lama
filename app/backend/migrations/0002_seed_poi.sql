-- +goose Up
-- Seed development: 12 POI, 4 kategori, 48 narasi (id/en/cn/jp).
-- Sumber teks: content/<identifier>/narasi/*.md (UNSOED, sudah diperbaiki EYD untuk id).
-- Koordinat: data publik. Titik UMKM perlu validasi UNSOED.
-- Audio: /assets/audio/<identifier>/<kode>-<identifier>.<mp3|m4a>.

INSERT INTO kategori (id, nama) VALUES
    (1, 'Kawasan Bersejarah'),
    (2, 'Bangunan Bersejarah'),
    (3, 'Tempat Ibadah'),
    (4, 'UMKM & Kuliner')
ON CONFLICT (id) DO NOTHING;

WITH poi_data(identifier, nama, kategori_id, latitude, longitude) AS (
    VALUES
    ('kota-lama-banyumas', 'Kota Lama Banyumas', 1, -7.5127968, 109.294025),
    ('museum-wayang-sendang-mas', 'Museum Wayang Sendang Mas Banyumas', 2, -7.5147822, 109.2942198),
    ('masjid-agung-nur-sulaiman', 'Masjid Agung Nur Sulaiman', 3, -7.5166007, 109.2927596),
    ('bale-adipati-mrapat', 'Bale Adipati Mrapat', 2, -7.5146199, 109.2938390),
    ('sumur-mas', 'Sumur Mas', 1, -7.5141785, 109.2938199),
    ('rumah-lengger', 'Rumah Lengger', 2, -7.514348, 109.2944465),
    ('taman-sari', 'Taman Sari (Banyumas Heritage City Garden)', 1, -7.5138947, 109.2938439),
    ('klenteng-boen-tek-bio', 'Klenteng Boen Tek Bio', 3, -7.5104904, 109.2940282),
    ('kawasan-mruyung-dan-pecinan', 'Kawasan Mruyung dan Pecinan', 1, -7.5118674, 109.2938909),
    ('roti-mruyung-guesthouse-cafe', 'Roti Mruyung Guesthouse & Cafe', 4, -7.5126957, 109.2937846),
    ('kumala-coffee-eatery-store', 'Kumala Coffee Eatery & Store', 4, -7.5125205, 109.2950543),
    ('foto-sewa-baju-adat-banyumas', 'Foto dan Sewa Baju Adat Banyumas', 4, -7.5141721, 109.293341)
),
inserted AS (
    INSERT INTO poi (identifier, nama, kategori_id, latitude, longitude, galeri_urls, metadata)
    SELECT identifier, nama, kategori_id, latitude, longitude, '{}',
           '{"sumber":"UNSOED","validasi_koordinat":"diperlukan"}'::jsonb
    FROM poi_data
    ON CONFLICT (identifier) DO UPDATE SET nama = EXCLUDED.nama
    RETURNING id, identifier
)
INSERT INTO narasi (poi_id, bahasa, teks_narasi, audio_url)
SELECT i.id, v.bahasa::bahasa_code, v.teks, v.audio
FROM inserted i
JOIN (
    VALUES
    ('kota-lama-banyumas', 'id', 'Kota Lama Banyumas

Kota Lama Banyumas merupakan kawasan bersejarah yang dulu menjadi pusat pemerintahan Kabupaten Banyumas sebelum akhirnya pindah ke Purwokerto. Di sini, wisatawan dapat menjumpai bangunan-bangunan lawas bergaya Jawa, Tionghoa, dan kolonial yang masih terawat. Kawasan ini juga sudah direvitalisasi sehingga menjadi area wisata yang lebih rapi, estetik, dan memiliki spot foto yang menarik. Tidak hanya tersedia wisata budaya dan sejarah, tersedia pula kafe serta pusat UMKM yang menjual produk lokal. Sering pula diadakan pertunjukan seni tradisional yang membuat kawasan ini semakin hidup.', '/assets/audio/kota-lama-banyumas/id-kota-lama-banyumas.mp3'),
    ('kota-lama-banyumas', 'en', 'Banyumas Old Town

Banyumas Old Town is a historic area that was once the administrative center of Banyumas Regency before the capital moved to Purwokerto. Here, visitors can find well-preserved old buildings in Javanese, Chinese, and colonial styles. The area has also been revitalized into a neater, more aesthetic tourist destination with attractive photo spots. In addition to cultural and historical tourism, there are cafés and UMKM (small and medium enterprise) centers selling local products. Traditional art performances are also regularly held, making the area even more lively.', '/assets/audio/kota-lama-banyumas/en-kota-lama-banyumas.mp3'),
    ('kota-lama-banyumas', 'cn', '万由马士县老城
万由马士县老城是一片具有重要历史价值的城区。这里曾是万由马士县的行政中心，后来县政府迁至普禾加多。如今，游客仍能在此看到保存完好的爪哇传统风格、中式风格以及荷兰殖民时期风格的建筑。经过修缮与活化更新，万由马士县老城环境愈发整洁美观，还新增了多处特色打卡点。除了丰富的历史文化旅游资源，这里还有各具特色的咖啡馆，以及销售当地产品的中小微企业（UMKM）展销中心。
此外，万由马士县老城还时常上演传统艺术表演，为这片历史街区增添了浓郁的文化气息与生机。', '/assets/audio/kota-lama-banyumas/cn-kota-lama-banyumas.mp3'),
    ('kota-lama-banyumas', 'jp', 'バニュマス旧市街
バニュマス旧市街は、行政中心地がプルウォケルトに移転する前にバニュマス県の中心地であった歴史的なエリアです。ここでは、観光客が今なお良好に保存されているジャワ調、中華調、そしてコロニアルの古い建築物を見ることができます。このエリアは再開発が施されたことで、より整然として美しく、魅力的な写真スポットを備えた観光エリアへと生まれ変わりました。文化・歴史観光だけでなく、カフェや地元製品を販売する中小微小企業 (UMKM）センターもあります。伝統芸能の公演も頻繁に開催され、このエリアをよりいっそう活気づけています。', '/assets/audio/kota-lama-banyumas/jp-kota-lama-banyumas.m4a'),
    ('museum-wayang-sendang-mas', 'id', 'Museum Wayang Sendang Mas Banyumas

Museum ini mulai dibangun sejak tahun 1982 dan terus dikembangkan sampai sekarang. Nama Sendang Mas merupakan bentuk singkat dari Seni Pedalangan Banyumas. Hal ini untuk menegaskan betapa berbedanya Wayang Gagrag Banyumasan dengan jenis wayang lainnya.

Koleksi museum tidak hanya berupa jenis wayang yang mencerminkan lintasan sejarah, melainkan juga sejumlah alat bantu pertunjukan wayang seperti blencong sebagai alat tata cahaya, gamelan sebagai alat musik wayang baku, calung sebagai alat musik gagrag Banyumasan hingga pakeliran atau layar.

Yuk, ajak teman dan keluarga Anda untuk datang ke sini!', '/assets/audio/museum-wayang-sendang-mas/id-museum-wayang-sendang-mas.mp3'),
    ('museum-wayang-sendang-mas', 'en', 'Museum Wayang Sendang Mas Banyumas

Construction of the museum began in 1982 and has continued ever since. The name Sendang Mas is an abbreviation of Seni Pedalangan Banyumas (the puppetry art of Banyumas), emphasizing how distinct the Banyumasan style of wayang is from other kinds of puppets.

The collection includes not only wayang figures that reflect historical trajectories, but also various performance tools: the blencong for lighting, the gamelan as the standard wayang ensemble, the calung as a Banyumasan-style instrument, and the pakeliran or screen.

Why not bring your friends and family along?', '/assets/audio/museum-wayang-sendang-mas/en-museum-wayang-sendang-mas.mp3'),
    ('museum-wayang-sendang-mas', 'cn', '万由马士县森当玛斯(Sendang Mas)皮影博物馆

万由马士县森当玛斯（Sendang Mas）皮影博物馆始建于 1982 年，历经持续建设与发展，沿用至今。“Sendang Mas” 取自 “Seni Pedalangan Banyumas” 的缩写，意为 “万由马士县木偶戏艺术”。
馆名彰显了万由马士县独有的皮影戏传统，突出 “班尤加斯风格皮影（Wayang Gagrag Banyumasan）” 在艺术风格、表演形式与地方特色上区别于其他流派的鲜明特质。', '/assets/audio/museum-wayang-sendang-mas/cn-museum-wayang-sendang-mas.mp3'),
    ('museum-wayang-sendang-mas', 'jp', 'バニュマス・センダン・マス影絵博物館

この博物館は1982年に建設が始まり、現在に至るまで開発が続けられています。”Sendang Mas” という名称は バニュマス人形遣い芸術の略称です。これは、バニュマススタイルのワヤン (Wayang Gagrag Banyumasan）が他の種類のワヤンとどれほど異なるかを強調するためのものです。
博物館のコレクションは、歴史の足跡を反映するワヤンの種類だけでなく、照明器具としての「ブレンチョン」、標準的なワヤン伴奏楽器としての「ガムラン」、バニュマススタイルの楽器である ”Calung”、さらには ”Pakeliran”（スクリーン）に至るまで、数々のワヤン公演の道具類も展示されています。
ぜひ、お友達やご家族を誘って遊びに来てください！', '/assets/audio/museum-wayang-sendang-mas/jp-museum-wayang-sendang-mas.m4a'),
    ('masjid-agung-nur-sulaiman', 'id', 'Masjid Agung Nur Sulaiman

Masjid Agung Nur Sulaiman ini merupakan masjid peninggalan Kyai Nurdaiman Demang Gumelem I yang menjadi da''i atau juru dakwah pertama kali ketika masjid ini didirikan. Masjid ini telah berusia lebih dari 400 tahun dibangun pada masa pemerintahan Bupati Banyumas Yoedanegara II. Sampai sekarang masjid ini masih berdiri kokoh. Setiap hari dipakai sebagai sarana ibadah khususnya untuk salat Jumat.', '/assets/audio/masjid-agung-nur-sulaiman/id-masjid-agung-nur-sulaiman.mp3'),
    ('masjid-agung-nur-sulaiman', 'en', 'Nur Sulaiman Grand Mosque

Masjid Agung Nur Sulaiman is a legacy of Kyai Nurdaiman Demang Gumelem I, who became the first da''i (preacher) when the mosque was founded. More than 400 years old, it was built during the reign of Banyumas Regent Yoedanegara II. To this day the mosque still stands firm. It is used daily for worship, especially the Friday prayer.', '/assets/audio/masjid-agung-nur-sulaiman/en-masjid-agung-nur-sulaiman.mp3'),
    ('masjid-agung-nur-sulaiman', 'cn', '努尔·苏莱曼大清真寺

努尔・苏莱曼大清真寺历史悠久，由先贤基亚伊・努尔代曼・德芒・古莱莱姆一世（Kyai Nurdaiman Demang Gumelem I）倡建并留存至今。他在清真寺落成之初便担任首任伊斯兰传教者，在此弘扬教义。
寺院始建于万由马士县县长约达内加拉二世（Yoedanegara II）执政时期，迄今已有四百余年历史。虽历经沧桑，建筑依旧坚固，保存完好。
如今，这里仍是当地穆斯林重要的宗教活动场所，每日均有信众前来礼拜，尤以周五的主麻聚礼最为隆重。', '/assets/audio/masjid-agung-nur-sulaiman/cn-masjid-agung-nur-sulaiman.m4a'),
    ('masjid-agung-nur-sulaiman', 'jp', 'ヌル・スライマン大モスク

ヌル・スライマン大モスクは、このモスクが設立された際に最初のイスラム布教者となったKyai Nurdaiman Demang Gumelem 1世の遺産であるモスクです。このモスクはバニュマス摂政のユダネガラ2世の統治時代に建設され、400年以上の歴史を誇ります。現在でも頑丈に立っており、毎日、特に金曜礼拝のための礼拝施設として使用されています。', '/assets/audio/masjid-agung-nur-sulaiman/jp-masjid-agung-nur-sulaiman.m4a'),
    ('bale-adipati-mrapat', 'id', 'Bale Adipati Mrapat

Nama bangunan ini diambil dari julukan pendiri sekaligus Bupati pertama Banyumas, Raden Joko Kaiman (Adipati Mrapat). Setelah diangkat menjadi Adipati Wirasaba oleh Sultan Pajang pada tahun 1582, Raden Joko Kaiman membagi (mrapat) wilayah kekuasaannya menjadi empat bagian untuk saudara-saudaranya demi mencegah perselisihan, yang dikenal dengan peristiwa Mrapat (membagi empat). Pada tahun 1937 bangunan ini dipindah ke Purwokerto karena ibu kota berpindah ke Purwokerto. Pada tanggal 22 Desember 2022, untuk menjaga nilai sejarah di lokasi asalnya, dibangunlah pendopo replika di Kota Lama Banyumas dan diresmikan dengan nama Bale Adi Mrapat. Penggunaan kata Bale mengusung semangat budaya Banyumas, mencerminkan tempat berkumpul rakyat yang egaliter, terbuka, dan dekat dengan masyarakat—sesuai dengan karakter khas warga Banyumas yang cablaka/blakasuta (terbuka dan apa adanya).', '/assets/audio/bale-adipati-mrapat/id-bale-adipati-mrapat.mp3'),
    ('bale-adipati-mrapat', 'en', 'Bale Adipati Mrapat

This building takes its name from the nickname of Banyumas''s founder and first regent, Raden Joko Kaiman (Adipati Mrapat). After being appointed Adipati of Wirasaba by the Sultan of Pajang in 1582, Raden Joko Kaiman divided his realm into four parts for his siblings to prevent conflict—an event known as Mrapat (the division into four). In 1937 the building was moved to Purwokerto when the capital relocated there. On 22 December 2022, to preserve its historical value at the original site, a replica pendopo was built in Banyumas Old Town and inaugurated as Bale Adi Mrapat. The word Bale carries the spirit of Banyumas culture, reflecting an egalitarian, open gathering place close to the people—in keeping with the characteristic cablaka/blakasuta (frank and unpretentious) nature of the local community.', '/assets/audio/bale-adipati-mrapat/en-bale-adipati-mrapat.mp3'),
    ('bale-adipati-mrapat', 'cn', '阿迪帕蒂·姆拉帕特会堂

本建筑得名于万由马士县开创者、首任县长拉登・佐科・凯曼（Raden Joko Kaiman）的尊号 —— 阿迪帕蒂・姆拉帕特（Adipati Mrapat）。1582 年，拉登・佐科・凯曼受帕章苏丹委任，成为维拉萨巴（Wirasaba）地区的统治者。为避免家族纷争，他将辖地一分为四，交由族人分管，史称 “姆拉帕特”—— 当地语中即 “四分” 之意，尊号亦由此而来。1937 年，县府迁往普禾加多，建筑亦随之迁移。为留存原址历史意蕴，2022 年 12 月 22 日，万由马士县老城落成传统会堂（Pendopo）仿建建筑，定名 “巴莱・阿迪・姆拉帕特（Bale Adi Mrapat）” 并正式启用。“巴莱（Bale）” 承载着万由马士县的文化精神：它不仅是公共聚会议事之所，更象征平等、开放、亲民的治理理念，契合当地居民坦率真诚、质朴无华的处世品格。堂（pendopo）的复原建筑，并以“Bale Adi Mrapat”之名正式启用。名称中的“Bale”体现了班尤马斯的地方文化精神。在当地文化中，bale不仅是人们聚集和交流的空间，也象征着平等、开放以及与民众之间的亲近关系。这种理念与班尤马斯人特有的cablaka/blakasuta性格相呼应，即坦率、真诚、不矫饰、有什么就说什么的处世方式。', '/assets/audio/bale-adipati-mrapat/cn-bale-adipati-mrapat.m4a'),
    ('bale-adipati-mrapat', 'jp', 'バレ・アディパティ・ムラパット 

この建物の名称は、バニュマスの創設者であり初代摂政でもあるRaden Joko Kaiman（Adipati Mrapat）の通称に由来しています。1582年にパジャン・スルタンによってアディパティ・ウィラサバに任命された後、ラーデン・ジョコ・カイマンは争いを防ぐため、自身の統治領土を兄弟たちのために4つに分割（ムラパット）しました。これが「ムラパット（4分割）の出来事」として知られています。1937年、県都がプルウォケルトに移転したため、この建物もプルウォケルトへ移築されました。そして2022年12月22日、元の場所での歴史的価値を維持するため、バニュマス旧市街にレプリカの大ホールが建設され、「バレ・アディ・ムラパット」と命名されて落成しました。「バレー」という言葉の使用はバニュマスの文化精神を担っており、平等主義で開放的、かつ人々に近い民衆の集いの場を反映しています。これは、バニュマス人特有の性格であるcablaka/blakasuta（開放的で飾り気がない）にふさわしいものです。', '/assets/audio/bale-adipati-mrapat/jp-bale-adipati-mrapat.mp3'),
    ('sumur-mas', 'id', 'Sumur Mas

Sumur Mas (sering disebut juga Sendang Mas) adalah situs mata air bersejarah yang terletak di kawasan Taman Sari, persis di belakang kompleks bekas Pendopo/Kadipaten Banyumas (Kota Lama Banyumas). Mata air ini diyakini berkaitan erat dengan penamaan dan asal-usul kata "Banyumas" (dari kata Banyu = Air, dan Mas = Emas). Menurut catatan tradisi lokal dan sejarah Banyumas, situs ini ditemukan sekitar tahun 1708 oleh Adipati Yoedanegara II. Fungsi Sumur Mas ini awalnya penyedia pasokan air bersih bagi keperluan harian keluarga Adipati, kerabat sarana Taman Sari, dan warga sekitar pada awal berdirinya Kota Lama Banyumas serta merupakan simbol identitas daerah sebagai cikal bakal toponimi (asal-usul nama) wilayah Banyumas. Saat ini beralih fungsi sebagai situs cagar budaya dan edukasi sejarah, wisata spiritual dan tradisi budaya, serta pelestarian lingkungan dan ketersediaan air karena melakukan konservasi sumber daya air tanah di area tersebut.', '/assets/audio/sumur-mas/id-sumur-mas.mp3'),
    ('sumur-mas', 'en', 'Sumur Mas

Sumur Mas (also known as Sendang Mas) is a historic spring site located in the Taman Sari area, right behind the former Pendopo/Kadipaten complex of Banyumas (Banyumas Old Town). The spring is closely linked to the naming and origin of the word "Banyumas" (from banyu, meaning water, and mas, meaning gold). According to local tradition and Banyumas history, the site was discovered around 1708 by Adipati Yoedanegara II. Its original function was to supply clean water for the daily needs of the regent''s family, those associated with Taman Sari, and local residents when Banyumas Old Town was first established. It also became a symbol of regional identity as the origin of the area''s toponym. Today it serves as a cultural heritage site for historical education, spiritual tourism and cultural tradition, as well as environmental preservation and groundwater conservation in the area.', '/assets/audio/sumur-mas/en-sumur-mas.mp3'),
    ('sumur-mas', 'cn', '金泉（Sumur Mas）

金泉（Sumur Mas，亦称 Sendang Mas）是一处历史名泉，坐落于万由马士县老城塔曼萨里（Taman Sari）片区，正位于昔日县府建筑群后方。
此地与 “万由马士县” 一名渊源深厚：当地语中 “banyu” 为水、“mas” 为金，故 “万由马士县” 意即 “金水” 或 “金色之水”。据地方史志记载，泉水由阿迪帕蒂・尤达内加拉二世（Adipati Yudanegara II）于 1708 年发现。
建城之初，金泉为王室眷属、塔曼萨里苑区及周边居民提供洁净水源，同时也成为地域象征与地名由来的重要史证。
如今，金泉已不再仅作供水之用，而是兼具文化遗产、史教基地、精神朝圣地、民俗展演舞台与生态保护等多重功能，在涵养地下水源、维系生态方面亦发挥重要作用。', '/assets/audio/sumur-mas/cn-sumur-mas.m4a'),
    ('sumur-mas', 'jp', 'スムール・マス

スムール・マス（「スンダン・マス」とも呼ばれる）は、古いバニュマス役所のすぐ裏にあるタマン・サリ地区にある歴史的な湧き水の場所です。
この湧き水は、「バニュマス」という名前の由来（「Banyu＝水」と「Mas＝金」）と深い関係があると考えられています。地域の伝統的な記録やバニュマスの歴史によると、この場所は1708年ごろにアディパティ・ユダネガラ2世によって発見されました。
このスムール・マスの役割は、もともとバニュマス旧市街ができたころ、アディパティの家族やタマン・サリの親戚、そして近くの住民が毎日使うきれいな水を送ることでした。また、バニュマスという名前が生まれた場所として、地域のシンボルでもありました。
現在は、文化財や歴史を学ぶ場所、宗教や伝統文化の観光地、そして地下水を守るための環境保全の場所として使われています。', '/assets/audio/sumur-mas/jp-sumur-mas.mp3'),
    ('rumah-lengger', 'id', 'Rumah Lengger

Lengger merupakan kesenian rakyat kuno berbasis ritus kesuburan dan ungkapan rasa syukur yang telah berkembang sejak ratusan tahun lalu di wilayah Banyumas. Sebagai upaya untuk merekam jejak sejarah tari Lengger agar tidak punah, serta mengangkat martabat kesenian rakyat yang dahulunya sering dipandang sebelah mata, sehingga pada tahun 2021 berdirilah rumah Lengger ini. Pendirian ini diinisiasi oleh penari ternama asal Banyumas, Rianto, berkolaborasi dengan Pemerintah Kabupaten Banyumas dan komunitas seni lokal.

Fungsi utama dari Rumah Lengger ini adalah sebagai museum dan arsip digital yang menyimpan artefak sejarah seperti selendang, sampur, busana tari klasik, instrumen musik calung, serta galeri foto dan arsip para maestro Lengger Banyumas (seperti Maestro Dariah). Selain itu, Rumah Lengger ini juga berfungsi sebagai sanggar dan tempat latihan serta Pusat Pengkajian Budaya.
Rumah Lengger ini juga bermanfaat dalam proses regenerasi seniman muda, daya tarik wisata Kota Lama serta pemberdayaan ekonomi kreatif.', '/assets/audio/rumah-lengger/id-rumah-lengger.mp3'),
    ('rumah-lengger', 'en', 'Rumah Lengger

Lengger is an ancient folk art rooted in fertility rituals and expressions of gratitude that has developed in the Banyumas region for hundreds of years. To record the history of the Lengger dance before it disappears, and to elevate the dignity of folk art once looked down upon, Rumah Lengger was established in 2021. The initiative was led by renowned Banyumas dancer Rianto, in collaboration with the Banyumas Regency government and local arts communities.

The main function of Rumah Lengger is as a museum and digital archive preserving historical artifacts such as selendang and sampur shawls, classical dance costumes, calung musical instruments, and a photo gallery and archive of Banyumas Lengger maestros (such as Maestro Dariah). It also serves as an arts studio, a practice space, and a Center for Cultural Studies.
Rumah Lengger also contributes to the regeneration of young artists, the tourism appeal of the Old Town, and the empowerment of the creative economy.', '/assets/audio/rumah-lengger/en-rumah-lengger.mp3'),
    ('rumah-lengger', 'cn', 'Lengger艺术之家

伦格尔（Lengger）是万由马士县流传久远的民间传统舞蹈艺术，源起于祈愿丰收、人丁兴旺与感恩酬神的古老仪式，绵延至今已有数百年历史。
为抢救、记录并传承这门濒临式微的艺术，提升其社会认同，伦格尔艺术之家于 2021 年正式创立。
项目由当地知名舞蹈家里安托（Rianto）倡议，与万由马士县县政府及本土艺术团体携手共建。这里既是伦格尔舞艺的典藏记忆之所，也是弘扬地方艺术、培育新生力量的重要平台。', '/assets/audio/rumah-lengger/cn-rumah-lengger.m4a'),
    ('rumah-lengger', 'jp', 'レンガー館 (Rumah Lengger)

レンガー館は、豊穣の祈りや感謝の気持ちを表す儀式に由来し、バニュマス地方で何百年も前から受け継がれてきた伝統民俗芸能です。

この歴史あるレンガー舞踊の足跡を後世に残すとともに、かつては軽視されがちだった民俗芸能の尊厳を高めるため、2021年にこの「レンガー館（Rumah Lengger）」が設立されました。設立にあたっては、バニュマス出身の著名な舞踊家・リアント（Rianto）氏が発起人となり、バニュマス県政府や地元の芸術コミュニティと協働して実現しました。

当館の主な役割は、歴史的な衣装（スレンダンやサンプール）、伝統楽器「チャルン（Calung）」などの展示、ならびにダリア（Dariah）氏をはじめとするバニュマス・レンガーの巨匠（マエストロ）たちの写真や記録を保管する「ミュージアム＆デジタルアーカイブ」です。さらに、「稽古場・スタジオ」や「文化研究の中心地」としての機能も備えています。

また、若い世代への技術継承、旧市街の観光の目玉としての活用、さらにはクリエイティブ経済の活性化にも大きく貢献しています。', '/assets/audio/rumah-lengger/jp-rumah-lengger.mp3'),
    ('taman-sari', 'id', 'Taman Sari (Banyumas Heritage City Garden)

Taman Sari berfungsi sebagai taman istana (royal garden) tempat peristirahatan Adipati beserta keluarga, area rekreasi keluarga istana, sekaligus tempat menyambut tamu-tamu kehormatan kerajaan/kolonial. Kawasan Taman Sari dirancang mengelilingi mata air keramat Sumur Mas (Sendang Mas) serta dilengkapi fasilitas pendukung kediaman adipati. Seiring berjalannya waktu dan penataan kawasan Kota Lama Banyumas oleh Kementerian PUPR dan Pemkab Banyumas, Taman Sari dipercantik kembali tanpa menghilangkan struktur heritage dan nilai sejarah utamanya.

Fungsi utama dari Taman Sari ini antara lain sebagai ruang terbuka hijau dan rekreasi publik, pusat integrasi destinasi budaya, serta wadah kegiatan seni dan ekosistem kreatif. Taman Sari juga memiliki manfaat untuk masyarakat dan pariwisata yaitu sebagai Ikon Wisata Kota Lama, edukasi tata kota tradisional Jawa dan penggerak ekonomi lokal.', '/assets/audio/taman-sari/id-taman-sari.mp3'),
    ('taman-sari', 'en', 'Taman Sari (Banyumas Heritage City Garden)

Taman Sari served as a royal garden—a place of rest for the regent and his family, a recreation area for the royal household, and a venue for welcoming honored royal and colonial guests. The garden was laid out around the sacred spring of Sumur Mas (Sendang Mas) and equipped with facilities supporting the regent''s residence. Over time, and through the revitalization of Banyumas Old Town by the Ministry of Public Works and Housing (PUPR) and the Banyumas Regency government, Taman Sari was beautified again without losing its heritage structure and core historical value.

Its main functions include serving as green open space and public recreation, a hub integrating cultural destinations, and a venue for arts activities and the creative ecosystem. Taman Sari also benefits the community and tourism as an icon of the Old Town, an educational site on traditional Javanese urban planning, and a driver of the local economy.', '/assets/audio/taman-sari/en-taman-sari.mp3'),
    ('taman-sari', 'cn', '塔曼萨里（班尤马斯历史文化城市花园）

塔曼萨里（Taman Sari）曾是王室御园，供地方统治者及其眷属休憩游赏，亦用以接待贵宾与殖民时期政要。
园区依傍圣泉金泉而建，配套府邸设施。经印尼公共工程与住房部（PUPR）及县政府协同整治修缮，塔曼萨里在完整保留历史风貌与价值的前提下焕新提质。
如今，这里兼具城市绿地、休闲公园、文化枢纽、艺术展演与创意产业孵化等多重功能。
作为老城地标，塔曼萨里既是展示爪哇传统营建智慧与地域文化的科普窗口，也是推动文旅融合与地方经济创新发展的重要引擎。', '/assets/audio/taman-sari/cn-taman-sari.m4a'),
    ('taman-sari', 'jp', 'タマン・サリ (Banyumas Heritage City Garden)

タマン・サリ（Taman Sari）は、かつて領主（アディパティ）とその一族が休息をとる「王宮庭園（ロイヤル・ガーデン）」であり、王家の憩いの場、そして王室や植民地政府の賓客をお迎えする迎賓の場として機能していました。敷地全体は、神聖な湧水「スモール・マス（Sumur Mas / Sendang Mas）」を囲むように設計され、領主の邸宅を支える施設が整えられていました。

時代の変化とともに、公共事業・国民住宅省（PUPR）およびバニュマス県政府によるバニュマス旧市街の再開発事業の一環として、タマン・サリは歴史的建築構造や価値を損なうことなく、美しく現代に蘇りました。

当庭園の主な役割は、市民が集う「緑地公園・憩いの場」、周辺の文化スポットをつなぐ「文化観光の拠点」、と「芸術活動やクリエイティブエコシステムを育む場」です。

また、旧市街のシンボル的観光名所としてだけでなく、ジャワの伝統的な都市計画を学ぶ「歴史・教育の場」、さらには「地域経済を活性化する原動力」として、地域社会や観光に大きく貢献しています。', '/assets/audio/taman-sari/jp-taman-sari.m4a'),
    ('klenteng-boen-tek-bio', 'id', 'Klenteng Boen Tek Bio

Klenteng Boen Tek Bio Banyumas merupakan salah satu tempat yang memiliki nilai budaya dan sejarah yang kuat, terutama karena adanya perpaduan antara budaya Tionghoa dan budaya Jawa. Perpaduan tersebut dapat dilihat dari bangunan, ritual, altar, sajian, hingga berbagai tradisi yang masih dijaga hingga saat ini. Selain sebagai tempat ibadah, klenteng ini juga menjadi ruang budaya yang terbuka bagi masyarakat dari berbagai agama dan latar belakang.

Keberadaan Boen Tek Bio menunjukkan bahwa keberagaman dapat hidup berdampingan melalui sikap toleransi, saling menghargai, dan menjaga warisan budaya. Berbagai kegiatan sosial dan budaya yang melibatkan masyarakat serta generasi muda juga menjadi upaya untuk mempertahankan budaya agar tetap dikenal. Oleh karena itu, Boen Tek Bio bukan hanya menarik untuk dipahami dari sisi sejarah dan keagamaannya, tetapi juga menjadi tempat yang menarik untuk dikunjungi dan mengenal lebih dekat perpaduan budaya Tionghoa dan Jawa di Banyumas.', '/assets/audio/klenteng-boen-tek-bio/id-klenteng-boen-tek-bio.mp3'),
    ('klenteng-boen-tek-bio', 'en', 'Boen Tek Bio Temple

Boen Tek Bio Temple in Banyumas is a place of strong cultural and historical value, especially for its blend of Chinese and Javanese culture. This blend can be seen in its architecture, rituals, altars, offerings, and the various traditions still preserved today. Besides being a place of worship, the temple is also an open cultural space for people of all religions and backgrounds.

The existence of Boen Tek Bio shows that diversity can coexist through tolerance, mutual respect, and the preservation of cultural heritage. Various social and cultural activities involving the community and younger generations are also efforts to keep the culture alive. Therefore, Boen Tek Bio is not only fascinating to understand from a historical and religious perspective, but also an inviting place to visit and get closer to the fusion of Chinese and Javanese culture in Banyumas.', '/assets/audio/klenteng-boen-tek-bio/en-klenteng-boen-tek-bio.mp3'),
    ('klenteng-boen-tek-bio', 'cn', '文德庙（Boen Tek Bio）

万由马士县文德庙（Boen Tek Bio）历史底蕴深厚，最鲜明的特色是中华文化与爪哇文化水乳交融 —— 建筑形制、仪轨规制、供器陈设与节庆习俗无不彰显融合之美。
这里既是宗教道场，也是开放包容的文化空间，欢迎各界人士不分信仰背景前来参观交流。
庙宇本身即是多元文化共生的典范：包容互尊、共护传承，不同信仰在此和谐共处。社区亦常举办面向民众与青年的公益文化活动，赓续文脉。
文德庙不仅是珍贵的史迹与宗教圣地，更是领略华爪文化交融魅力、体会当地多元社会风貌的绝佳窗口。', '/assets/audio/klenteng-boen-tek-bio/cn-klenteng-boen-tek-bio.m4a'),
    ('klenteng-boen-tek-bio', 'jp', 'クレンテン・ブン・テック・ビオ（Boen Tek Bio）

バニュマスのクレンテン・ブン・テック・ビオ（Boen Tek Bio）は、中華文化とジャワ文化の融合が見られる、非常に強い歴史的・文化的価値を持つ場所です。その調和は、建築様式、儀式、祭壇、お供え物、そして現在まで大切に受け継がれている多様な伝統の中に見て取ることができます。当寺院は単なる信仰の場にとどまらず、宗教や背景を問わず、誰もが訪れることができる開かれた文化の空間となっています。

ブン・テック・ビオの存在は、寛容と相互尊重の精神、そして文化遺産の継承を通じて、多様性が共に調和して生きていけることを示しています。地域住民や若い世代を巻き込んだ多様な社会・文化活動も、この伝統文化を次の世代へ伝え広めるための大切な取り組みです。

そのため、ブン・テック・ビオは歴史や宗教的な観点から深く理解する価値があるだけでなく、バニュマスにおける中華文化とジャワ文化の融合を間近で体感できる、魅力的な観光・文化スポットとなっています。', '/assets/audio/klenteng-boen-tek-bio/jp-klenteng-boen-tek-bio.m4a'),
    ('kawasan-mruyung-dan-pecinan', 'id', 'Kata Mruyung merujuk pada nama kawasan bersejarah di Banyumas. Di Jalan Mruyung (masuk wilayah Kelurahan Sudagaran, Kecamatan Banyumas), terdapat situs makam kuno bernama Panembahan Mbah Mruyung. Masyarakat setempat mengabadikan nama tokoh yang dimakamkan di tempat itu sebagai nama jalan.', '/assets/audio/kawasan-mruyung-dan-pecinan/id-kawasan-mruyung-dan-pecinan.mp3'),
    ('kawasan-mruyung-dan-pecinan', 'en', 'Mruyung and Chinatown Area

Mruyung refers to a historic area in Banyumas. On Jalan Mruyung (in Sudagaran Village, Banyumas District), there is an ancient grave site known as Panembahan Mbah Mruyung. The local community immortalized the name of the person buried there as the name of the street.', '/assets/audio/kawasan-mruyung-dan-pecinan/en-kawasan-mruyung-dan-pecinan.mp3'),
    ('kawasan-mruyung-dan-pecinan', 'cn', '“姆鲁荣（Mruyung）” 得名于万由马士县历史街区：街道位于苏达加兰（Sudagaran）社区，旁有先贤潘伦巴汉・姆巴・姆鲁荣古墓，街名即由此而来。', '/assets/audio/kawasan-mruyung-dan-pecinan/cn-kawasan-mruyung-dan-pecinan.mp3'),
    ('kawasan-mruyung-dan-pecinan', 'jp', '「ムルユン（Mruyung）」という言葉は、バニュマスの歴史ある地域名に由来しています。ムルユン通り（バニュマス郡スダガラン村）には、「パネムバハン・ムバ・ムルユン（Panembahan Mbah Mruyung）」という古い霊廟（お墓）が存在します。地元住民は、この地に祀られている人物の名前をたたえて、通りの名前に採用しました。', '/assets/audio/kawasan-mruyung-dan-pecinan/jp-kawasan-mruyung-dan-pecinan.mp3'),
    ('roti-mruyung-guesthouse-cafe', 'id', 'Roti Mruyung Guesthouse & Cafe

Roti Mruyung Guesthouse & Cafe, didirikan di jantung Kota Banyumas pada tahun 2022. Saat ini bangunan zaman kolonial Belanda telah dialihfungsikan sebagai restoran yang dilengkapi dengan bakery, kafe, dan Guesthouse dan memiliki 10 kamar dengan nuansa China-Belanda. Kami berada di Kompleks Kota Lama Banyumas, dan juga menyediakan oleh-oleh khas Banyumas yang berasal dari produk-produk UMKM seperti makanan-makanan ringan dan batik.
Apa yang dimulai sebagai toko roti kecil kini telah berkembang menjadi sebuah ruang hangat yang menyatukan aroma roti segar, kenikmatan kopi, dan kenyamanan sebuah rumah singgah. Setiap sudut tempat ini menyimpan cerita, setiap resep adalah perjalanan rasa, dan setiap tamu adalah bagian dari keluarga besar kami.

Kunjungi: https://www.rotimruyungcafe-guesthouse.com/', '/assets/audio/roti-mruyung-guesthouse-cafe/id-roti-mruyung-guesthouse-cafe.mp3'),
    ('roti-mruyung-guesthouse-cafe', 'en', 'Roti Mruyung Guesthouse & Cafe

Roti Mruyung Guesthouse & Cafe was established in the heart of Banyumas City in 2022. Today, this colonial-era building has been repurposed as a restaurant complete with a bakery, café, and guesthouse with 10 rooms blending Chinese and Dutch influences. We are located in the Banyumas Old Town complex and also offer Banyumas souvenirs from local UMKM products, such as snacks and batik.
What began as a small bread shop has grown into a warm space that brings together the aroma of fresh bread, the pleasure of coffee, and the comfort of a home away from home. Every corner holds a story, every recipe is a journey of flavor, and every guest becomes part of our extended family.

Visit us: https://www.rotimruyungcafe-guesthouse.com/', '/assets/audio/roti-mruyung-guesthouse-cafe/en-roti-mruyung-guesthouse-cafe.mp3'),
    ('roti-mruyung-guesthouse-cafe', 'cn', 'Roti Mruyung民宿与咖啡馆

姆鲁荣面包坊民宿咖啡馆（Roti Mruyung Guesthouse & Cafe）于 2022 年开业，坐落于老城核心。由荷属殖民时期建筑活化改造而成，集餐厅、烘焙坊、咖啡馆与民宿于一体，共设 10 间客房，整体设计融合中式与荷兰殖民风格。
店内除食宿服务外，亦展售万由马士县特色伴手礼 —— 本地中小微企业出品的风味零食、手工蜡染等一应俱全。
从一间小小面包坊起步，如今这里已是温馨聚合之所：新鲜麦香、醇厚咖啡与暖心居停完美相融。处处皆故事，味味是旅程，每位来客，都是这个大家庭的一员。


官网：
https://www.rotimruyungcafe-guesthouse.com/', '/assets/audio/roti-mruyung-guesthouse-cafe/cn-roti-mruyung-guesthouse-cafe.m4a'),
    ('roti-mruyung-guesthouse-cafe', 'jp', 'バニュマスの中心部に「Roti Mruyung Guesthouse & Cafe」

2022年、バニュマスの中心部に「Roti Mruyung Guesthouse & Cafe」が設立されました。

現在、このオランダ時代の建物は、ベーカリー、カフェ、ゲストハウスを併設したレストランとして活用されており、中国とオランダの雰囲気をあわせ持つ客室を10室備えています。当店はバニュマス旧市街エリアに位置し、地元UMKM（中小微小企業）が手掛けるスナック菓子やバティックなど、バニュマス特有のお土産も取り扱っております。

小さなパン屋から始まったこの場所は、現在、焼きたてパンの香り、美味しいコーヒー、そして宿泊施設としての心地よさがひとつになった温かい空間へと成長しました。この場所のあらゆる角に物語が秘められており、すべてのレシピが味わいの旅であり、訪れるすべてのお客様が私たちの大家族の一員です。
公式サイト：
https://www.rotimruyungcafe-guesthouse.com/', '/assets/audio/roti-mruyung-guesthouse-cafe/jp-roti-mruyung-guesthouse-cafe.mp3'),
    ('kumala-coffee-eatery-store', 'id', 'Kumala Coffee Eatery & Store

Kumala Coffee Eatery & Store adalah destinasi tempat berkumpul dan bersantai yang nyaman dan estetis di Kota Lama Banyumas. Mengusung konsep coffee, eatery, dan store, Kumala menawarkan beragam pilihan kopi berkualitas, hidangan lezat, serta suasana hangat yang cocok untuk berkumpul bersama teman, keluarga, maupun menyelesaikan pekerjaan.', '/assets/audio/kumala-coffee-eatery-store/id-kumala-coffee-eatery-store.mp3'),
    ('kumala-coffee-eatery-store', 'en', 'Kumala Coffee Eatery & Store

Kumala Coffee Eatery & Store is a comfortable and aesthetic place to gather and relax in Banyumas Old Town. Carrying the concept of coffee, eatery, and store, Kumala offers a wide range of quality coffees, delicious dishes, and a warm atmosphere—ideal for gathering with friends and family or getting some work done.', '/assets/audio/kumala-coffee-eatery-store/en-kumala-coffee-eatery-store.mp3'),
    ('kumala-coffee-eatery-store', 'cn', 'Kumala咖啡·餐饮·商店

库马拉(Kumala)咖啡餐食文创店（Kumala Coffee Eatery & Store）坐落于万由马士县老城，环境雅致，氛围怡人。
门店融合咖啡、轻食与文创好物，严选精品咖啡，餐食美味，空间温馨。无论是亲友小聚、家庭用餐，还是觅一处静谧办公，这里都是理想之选。', '/assets/audio/kumala-coffee-eatery-store/cn-kumala-coffee-eatery-store.m4a'),
    ('kumala-coffee-eatery-store', 'jp', 'Kumala Coffee Eatery & Store

「Kumala Coffee Eatery & Store」は、バニュマス旧市街にある、快適で洗練された集いの場です。コーヒー、お食事、ショップのコンセプトを掲げるKumalaでは、厳選された高品質なコーヒー、美味しいお料理、そしてご友人やご家族との団らん、さらにはお仕事にも最適な温かい雰囲気をご提供しています。', '/assets/audio/kumala-coffee-eatery-store/jp-kumala-coffee-eatery-store.mp3'),
    ('foto-sewa-baju-adat-banyumas', 'id', 'Nikmati pengalaman bernuansa tempo dulu dan nostalgia dengan mengenakan pakaian tradisional khas Banyumasan di tengah pesona arsitektur cagar budaya Kota Lama Banyumas. Jasa penyewaan baju adat dan fotografi profesional ini siap mengabadikan momen berkesan Anda saat menyusuri sudut-sudut estetis Kota Lama, mulai dari kawasan Jalan Mruyung hingga Pungkuran.

Rincian Tarif dan Paket
1. Penyewaan Baju Adat dan Tata Rias
Sewa Baju Adat: Rp50.000/orang
Jasa Tata Rias: Rp150.000/orang
Biaya Pemasangan Baju (Wanita tanpa Tata Rias): Rp15.000/orang

2. Paket Jasa Fotografi
Paket Reguler 1 (Rp125.000):
Durasi sesi foto 30 menit
Mendapatkan 25 file foto dan 5 file edit

Paket Reguler 2 (Rp200.000):
Durasi sesi foto 1 jam
Mendapatkan 40 file foto dan 5 file edit

Paket Unlimited Foto (Rp350.000):
Durasi sesi foto 1,5 jam
Bebas mengambil semua file foto (tanpa batas) dan 5 file edit
(Catatan: Penambahan file foto di luar paket dikenakan biaya Rp5.000/file)

Kontak dan Media Sosial
Untuk informasi pemesanan dan reservasi jadwal, Anda dapat menghubungi penyedia jasa resmi melalui:
Instagram: @kotalamamemories', '/assets/audio/foto-sewa-baju-adat-banyumas/id-foto-sewa-baju-adat-banyumas.mp3'),
    ('foto-sewa-baju-adat-banyumas', 'en', 'Banyumas Traditional Costume Rental and Photography

Enjoy a nostalgic, old-time atmosphere by wearing traditional Banyumasan attire amid the heritage architecture of Banyumas Old Town. This costume rental and professional photography service is ready to capture memorable moments as you explore the area''s charming corners, from Jalan Mruyung to Pungkuran.

Rates and Packages
1. Costume and Makeup Rental
Traditional costume rental: Rp50,000/person
Makeup service: Rp150,000/person
Costume fitting (women without makeup): Rp15,000/person

2. Photography Packages
Regular Package 1 (Rp125,000):
30-minute photo session
25 photo files and 5 edited files

Regular Package 2 (Rp200,000):
1-hour photo session
40 photo files and 5 edited files

Unlimited Photo Package (Rp350,000):
1.5-hour photo session
Unlimited photo files and 5 edited files
(Note: additional photos outside the package are charged Rp5,000/file)

Contact and Social Media
For booking information and schedule reservations, contact the official provider at:
Instagram: @kotalamamemories', '/assets/audio/foto-sewa-baju-adat-banyumas/en-foto-sewa-baju-adat-banyumas.mp3'),
    ('foto-sewa-baju-adat-banyumas', 'cn', '身着万由马士县传统服饰，徜徉老城街巷，在历史建筑间重拾旧时光韵致。本服务提供传统服饰租赁与专业摄影，从姆鲁荣街至蓬库兰（Pungkuran），每一处雅致景致都将成为您的专属取景框，定格难忘旅途。
套餐价格如下：

价格与套餐详情
1. 传统服饰租赁与化妆服务
传统服饰租赁：
Rp50.000 / 人
化妆服务：
Rp150.000 / 人
女性服饰穿戴服务（不含化妆）：
Rp15.000 / 人
2. 摄影服务套餐
常规套餐 1（Rp125.000）
拍摄时长：30分钟
包含25张原始照片及5张精修照片
常规套餐 2（Rp200.000）
拍摄时长：1小时
包含40张原始照片及5张精修照片
不限张数摄影套餐（Rp350.000）
拍摄时长：1.5小时
可获得全部拍摄照片及5张精修照片
备注：
如需增加套餐以外的照片，每张另收费Rp5.000。
联系方式与社交媒体
如需了解预订信息或预约拍摄时间，可通过以下官方账号联系服务提供方：
Instagram：@kotalamamemories', '/assets/audio/foto-sewa-baju-adat-banyumas/cn-foto-sewa-baju-adat-banyumas.m4a'),
    ('foto-sewa-baju-adat-banyumas', 'jp', 'バニュマス旧市街の文化財建築が持つ魅力の中で、バニュマス特有の伝統衣装を身にまとって、昔懐かしいノスタルジックな体験をお楽しみください。伝統衣装のレンタルとプロによる写真撮影サービスで、ムルユン通りからプンクラン地区まで、旧市街の美しいスポットを巡りながら思い出に残る瞬間を撮影いたします。

料金・プラン詳細
1. 伝統衣装レンタル ＆ メイクアップ
伝統衣装レンタル： 
Rp50.000 / 1人
メイクアップサービス： 
Rp150.000 / 1人
着付け代（メイクなしの女性）： 
Rp15.000 / 1人

2. 撮影プラン
ノーマルプラン 1（Rp125.000）
撮影時間 30分
全25カット（データお渡し）＋ レタッチ写真 5枚

ノーマルプラン 2（Rp200.000）
撮影時間 1時間
全40カット（データお渡し）＋ レタッチ写真 5枚

無制限撮影プラン（Rp350.000）
撮影時間 1時間半
全カットデータ無制限お渡し ＋ レタッチ写真 5枚
（※注：プラン外の写真追加は1枚につき Rp5.000）

お問い合わせ・SNS
ご予約や詳細のお問い合わせは、公式アカウントよりご連絡ください。
インスタ： @kotalamamemories', '/assets/audio/foto-sewa-baju-adat-banyumas/jp-foto-sewa-baju-adat-banyumas.mp3')
) v(identifier, bahasa, teks, audio) ON i.identifier = v.identifier
ON CONFLICT (poi_id, bahasa) DO UPDATE SET teks_narasi = EXCLUDED.teks_narasi, audio_url = EXCLUDED.audio_url;

-- +goose Down
DELETE FROM narasi;
DELETE FROM poi;
DELETE FROM kategori;
