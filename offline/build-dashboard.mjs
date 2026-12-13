import { createRequire } from 'node:module';
import { resolve, join } from 'node:path';

const [source, output]=process.argv.slice(2);
if(!source||!output)throw Error('교사용 사이트 소스와 출력 파일 경로가 필요합니다.');
const req=createRequire(join(resolve(source),'package.json'));
const {build}=req('esbuild');
await build({
  stdin:{contents:`
    import {createRoot} from 'react-dom/client';
    import Dashboard from './app/dashboard';
    const root=document.getElementById('dashboard');
    createRoot(root).render(<Dashboard gameUrl={root.dataset.game} />);
  `,resolveDir:resolve(source),loader:'tsx'},
  bundle:true,minify:true,format:'esm',jsx:'automatic',target:'es2022',
  define:{'process.env.NODE_ENV':'"production"'},outfile:resolve(output)
});
