'use strict';
// 예전에 나눠 준 링크도 같은 출석번호 화면으로 연결한다.
const entry=new URL('./',location.href);
const shared=new URLSearchParams(location.search).get('puzzle');
if(shared)entry.searchParams.set('puzzle',shared);
location.replace(entry);
