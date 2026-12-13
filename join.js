'use strict';
// Printed and bookmarked class invitations still open the same student number form.
const entry=new URL('./',location.href);
const shared=new URLSearchParams(location.search).get('puzzle');
if(shared)entry.searchParams.set('puzzle',shared);
entry.hash=location.hash;
location.replace(entry);
