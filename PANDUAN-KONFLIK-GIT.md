# Jika di situs muncul tulisan `<<<<<<< HEAD ... >>>>>>>`

Itu sisa **konflik git**. Penyebabnya: workflow "Perbarui halaman untuk Google" membuat commit otomatis
(ke `index.html`, `kepengurusan.html`, `sitemap.xml`, `lagu/`, `artikel/`) tiap 6 jam, sedangkan kamu
mengunggah perubahan dari komputer. Kalau dua-duanya menyentuh baris yang sama, git berhenti dan menulis penanda itu.

## Cara mengunggah tanpa konflik (kebiasaan baru)
1. Di folder repo, jalankan dulu:  `git pull --rebase`
2. Baru salin/timpa file dari zip, lalu: `git add -A` → `git commit -m "Update"` → `git push`

## Jika konflik sudah terjadi
Cari file bermasalah (PowerShell, di folder repo):

    Select-String -Path *.html,*.js,*.css,*.xml,js\*.js,css\*.css,lagu\*.html,artikel\*.html -Pattern '^<<<<<<<|^>>>>>>>' | Select-Object -Unique Path

Lalu untuk setiap file itu, **timpa dengan file yang sama dari zip** (zip berisi versi yang bersih), kemudian:

    git add -A
    git status
    # jika tertulis "rebase in progress":
    git -c core.editor=true rebase --continue
    git push

Halaman buatan bot (`lagu/`, `artikel/`, `kepengurusan.html`, `sitemap.xml`) akan dibuat ulang otomatis oleh workflow;
bisa dipercepat lewat GitHub → Actions → "Perbarui halaman untuk Google" → Run workflow.

## Pengaman
Generator SEO sekarang **berhenti dan tidak menyimpan apa pun** bila menemukan penanda konflik, dan workflow
menampilkan galat merah di tab Actions, jadi konflik tidak ikut tersalin ke puluhan halaman.
