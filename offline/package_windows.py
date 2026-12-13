"""Build the offline hand-in from the game and its existing teacher Site checkout."""
import argparse
from pathlib import Path
import shutil
import subprocess
import tempfile
import zipfile


def launcher(mode):
    return ('@echo off\r\nchcp 65001 >nul\r\ncd /d "%~dp0"\r\n'
            f'"runtime\\node.exe" --disable-warning=ExperimentalWarning "app\\server.mjs" {mode}\r\n'
            'if errorlevel 1 pause\r\n').encode('ascii')


def build(teacher, node, license_path, output):
    scripts=Path(__file__).resolve().parent
    game=scripts.parent
    version=subprocess.check_output([str(node),'--version'],text=True).strip()
    if subprocess.check_output([str(node),'-p','process.platform+"/"+process.arch'],text=True).strip()!='win32/x64':
        raise ValueError('Windows x64용 Node 실행 파일을 지정하세요.')
    if not license_path.is_file() or license_path.stat().st_size<10000:
        raise ValueError('이 Node 버전의 전체 LICENSE 파일이 필요합니다.')
    output.parent.mkdir(parents=True,exist_ok=True)
    with tempfile.TemporaryDirectory(dir=output.parent,prefix='build-') as temp:
        temp=Path(temp)
        bundle=temp/'dashboard.js'
        subprocess.run([str(node),str(scripts/'build-dashboard.mjs'),str(teacher),str(bundle)],check=True)
        archive=temp/'submit.zip'
        with zipfile.ZipFile(archive,'w',zipfile.ZIP_DEFLATED,compresslevel=6) as z:
            def add(file, dest):
                dest='학교탈출/'+str(dest).replace('\\','/')
                compressed=Path(file).suffix.lower() in {'.webp','.png','.jpg','.woff2','.mp4'}
                z.write(file,dest,compress_type=zipfile.ZIP_STORED if compressed else zipfile.ZIP_DEFLATED)
            for file in sorted(game.iterdir()):
                if file.is_file() and file.suffix in {'.js','.html','.css'} and file.name!='teacher.html':
                    add(file,'game/'+file.name)
            for folder in ('rooms','media','vendor','webgl'):
                for file in sorted((game/folder).rglob('*')):
                    if file.is_file():add(file,Path('game')/file.relative_to(game))
            add(game/'README.md','README.md')
            add(scripts/'사용안내.txt','시작 안내.txt')
            add(scripts/'server.mjs','app/server.mjs')
            for name in ('records','teacher-code'):
                add(teacher/'lib'/(name+'.mjs'),'app/lib/'+name+'.mjs')
            for migration in sorted((teacher/'drizzle').glob('*.sql')):
                add(migration,'app/schema/'+migration.name)
            add(bundle,'app/teacher/dashboard.js')
            add(teacher/'app'/'globals.css','app/teacher/dashboard.css')
            add(teacher/'public'/'favicon.svg','game/favicon.svg')
            add(teacher/'app'/'dashboard.tsx','source/dashboard.tsx')
            add(scripts/'build-dashboard.mjs','source/build-dashboard.mjs')
            for name in ('react','react-dom','scheduler'):
                add(teacher/'node_modules'/name/'LICENSE','licenses/'+name+'-LICENSE.txt')
            add(node,'runtime/node.exe')
            add(license_path,'licenses/Node-'+version+'-LICENSE.txt')
            for name,mode in [('학교탈출_실행','--open'),('교사기록_열기','--teacher'),('같은교실에서_실행','--lan --open')]:
                z.writestr('학교탈출/'+name+'.cmd',launcher(mode))
        with zipfile.ZipFile(archive) as z:
            if z.testzip():raise OSError('압축 파일의 검증에 실패했습니다.')
        archive.replace(output)
    print(str(output),output.stat().st_size,flush=True)


if __name__=='__main__':
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--teacher',required=True,type=Path)
    parser.add_argument('--node',type=Path,default=shutil.which('node'))
    parser.add_argument('--node-license',required=True,type=Path)
    parser.add_argument('--output',required=True,type=Path)
    args=parser.parse_args()
    build(args.teacher.resolve(),Path(args.node).resolve(),args.node_license.resolve(),args.output.resolve())
