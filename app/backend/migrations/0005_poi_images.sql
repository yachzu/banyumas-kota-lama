-- +goose Up
-- Foto web per POI: `galeri_urls` menyimpan basename (tanpa ekstensi), bukan URL.
-- Frontend menyusun path dari identifier + basename:
--   /assets/poi/<identifier>/thumbnails/<basename>.webp   grid galeri
--   /assets/poi/<identifier>/cover/<basename>.webp        kartu kecil 1:1
--   /assets/poi/<identifier>/carousel-image/<basename>.webp  kartu lebar & hero
--   /assets/poi/<identifier>/<basename>.webp              overlay zoom
-- Nomor 1 = cover, 2..N = isi carousel lalu sisanya. File dibuat oleh
-- app/frontend/scripts/generate-images.mjs.

UPDATE poi SET galeri_urls = ARRAY['1-bale-adipati-mrapat', '2-bale-adipati-mrapat', '3-bale-adipati-mrapat', '4-bale-adipati-mrapat', '5-bale-adipati-mrapat'] WHERE identifier = 'bale-adipati-mrapat';
UPDATE poi SET galeri_urls = ARRAY['1-foto-sewa-baju-adat-banyumas', '2-foto-sewa-baju-adat-banyumas', '3-foto-sewa-baju-adat-banyumas'] WHERE identifier = 'foto-sewa-baju-adat-banyumas';
UPDATE poi SET galeri_urls = ARRAY['1-kawasan-mruyung-dan-pecinan', '2-kawasan-mruyung-dan-pecinan'] WHERE identifier = 'kawasan-mruyung-dan-pecinan';
UPDATE poi SET galeri_urls = ARRAY['1-klenteng-boen-tek-bio', '2-klenteng-boen-tek-bio', '3-klenteng-boen-tek-bio', '4-klenteng-boen-tek-bio', '5-klenteng-boen-tek-bio', '6-klenteng-boen-tek-bio', '7-klenteng-boen-tek-bio', '8-klenteng-boen-tek-bio', '9-klenteng-boen-tek-bio', '10-klenteng-boen-tek-bio', '11-klenteng-boen-tek-bio', '12-klenteng-boen-tek-bio'] WHERE identifier = 'klenteng-boen-tek-bio';
UPDATE poi SET galeri_urls = ARRAY['1-kota-lama-banyumas', '2-kota-lama-banyumas', '3-kota-lama-banyumas', '4-kota-lama-banyumas', '5-kota-lama-banyumas', '6-kota-lama-banyumas', '7-kota-lama-banyumas', '8-kota-lama-banyumas', '9-kota-lama-banyumas', '10-kota-lama-banyumas', '11-kota-lama-banyumas', '12-kota-lama-banyumas', '13-kota-lama-banyumas', '14-kota-lama-banyumas', '15-kota-lama-banyumas', '16-kota-lama-banyumas'] WHERE identifier = 'kota-lama-banyumas';
UPDATE poi SET galeri_urls = ARRAY['1-kumala-coffee-eatery-store'] WHERE identifier = 'kumala-coffee-eatery-store';
UPDATE poi SET galeri_urls = ARRAY['1-masjid-agung-nur-sulaiman'] WHERE identifier = 'masjid-agung-nur-sulaiman';
UPDATE poi SET galeri_urls = ARRAY['1-museum-wayang-sendang-mas', '2-museum-wayang-sendang-mas', '3-museum-wayang-sendang-mas', '4-museum-wayang-sendang-mas', '5-museum-wayang-sendang-mas', '6-museum-wayang-sendang-mas', '7-museum-wayang-sendang-mas', '8-museum-wayang-sendang-mas', '9-museum-wayang-sendang-mas', '10-museum-wayang-sendang-mas', '11-museum-wayang-sendang-mas', '12-museum-wayang-sendang-mas', '13-museum-wayang-sendang-mas', '14-museum-wayang-sendang-mas', '15-museum-wayang-sendang-mas', '16-museum-wayang-sendang-mas'] WHERE identifier = 'museum-wayang-sendang-mas';
UPDATE poi SET galeri_urls = ARRAY['1-roti-mruyung-guesthouse-cafe', '2-roti-mruyung-guesthouse-cafe', '3-roti-mruyung-guesthouse-cafe', '4-roti-mruyung-guesthouse-cafe', '5-roti-mruyung-guesthouse-cafe', '6-roti-mruyung-guesthouse-cafe'] WHERE identifier = 'roti-mruyung-guesthouse-cafe';
UPDATE poi SET galeri_urls = ARRAY['1-rumah-lengger', '2-rumah-lengger'] WHERE identifier = 'rumah-lengger';
UPDATE poi SET galeri_urls = ARRAY['1-sumur-mas', '2-sumur-mas', '3-sumur-mas'] WHERE identifier = 'sumur-mas';
UPDATE poi SET galeri_urls = ARRAY['1-taman-sari', '2-taman-sari', '3-taman-sari', '4-taman-sari', '5-taman-sari', '6-taman-sari', '7-taman-sari', '8-taman-sari', '9-taman-sari', '10-taman-sari'] WHERE identifier = 'taman-sari';

-- +goose Down
UPDATE poi SET galeri_urls = '{}';
