// 패치노트와 index.html 수정 후 실행. 브라우저에서 매분 읽는 작은 배포 정보만 추린다.
'use strict';
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const root = path.resolve(__dirname, '..');
const read = file => fs.readFileSync(path.join(root, file), 'utf8');
const { version, entries } = vm.runInNewContext(
  read('js/patchnotes.js') + '\n({version: APP_VERSION, entries: PATCH_NOTES})'
);
const tags = [...read('index.html').matchAll(/<script src="js\/[^"]+?\.js\?v=(\d+)"/g)];
const builds = new Set(tags.map(m => m[1]));
if (builds.size !== 1 || entries[0].v !== version) throw Error('캐시 번호 또는 패치노트 버전을 확인하세요.');
const manifest = { version, build: Number(tags[0][1]), notes: entries.slice(0, 5).map(({v, title, items}) => ({v, title, items})) };
fs.writeFileSync(path.join(root, 'latest.json'), JSON.stringify(manifest, null, 2) + '\n');
