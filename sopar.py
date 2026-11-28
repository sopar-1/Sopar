#!/usr/bin/env python3
"""
sopar - banner glitch / retro hacker (tanpa install paket tambahan).
Jalankan: python3 sopar.py
Menu dan output berjalan di dalam kotak; terminal tidak ikut bergerak.
"""
import datetime
import getpass
import json
import os
import urllib.request
import random
import re
import subprocess
import secrets
import shutil
import string
import sys
import textwrap
import threading
import time

# Logo hacker (tengkorak ASCII)
HACKER = [
    "          _______",
    "       .-'       '-.",
    "      |   _     _   |",
    "     |   (_)   (_)   |",
    "     |       ^       |",
    "      |   .-----.   |",
    "       '-|  |||||  |-'",
    "         '-.......-'",
]

ART = [
    "███████╗ ██████╗ ██████╗  █████╗ ██████╗ ",
    "██╔════╝██╔═══██╗██╔══██╗██╔══██╗██╔══██╗",
    "███████╗██║   ██║██████╔╝███████║██████╔╝",
    "╚════██║██║   ██║██╔═══╝ ██╔══██║██╔══██╗",
    "███████║╚██████╔╝██║     ██║  ██║██║  ██║",
    "╚══════╝ ╚═════╝ ╚═╝     ╚═╝  ╚═╝╚═╝  ╚═╝",
]

GLITCH_CHARS = "░▒▓█▌▐#/\\|<>=+*:"
GLITCH_COLORS = [46, 82, 22, 255, 196]  # hijau, hijau terang, hijau gelap, putih, merah
CLEAN_COLORS = [22, 28, 34, 40, 46, 82]  # gradasi hijau matrix
HACKER_COLOR = 46  # hijau terminal
BORDER_COLOR = 46  # hijau terminal
TEXT_COLOR = 82  # hijau terang untuk isi kotak

GELAR = [
    "Raja Panel",
    "Legenda Pterodactyl",
    "Bot Maker Sejati",
    "Penjaga VPS",
    "Master Kode Kotlin",
    "Sultan Termux",
]

LOG_FILE = os.path.join(os.path.dirname(os.path.abspath(__file__)), "passwordlog.txt")

# Baris header di atas kotak: 1 + hacker 8 + 1 + banner 6 + 1 + status 4 + 1
HEADER_ROWS = 1 + len(HACKER) + 1 + len(ART) + 1 + 4 + 1
MIN_BOX_HEIGHT = 8

RESET = "\033[0m"
DIM = "\033[2m"
BOLD = "\033[1m"
HIDE_CURSOR = "\033[?25l"
SHOW_CURSOR = "\033[?25h"


def fg(code: int) -> str:
    return f"\033[38;5;{code}m"


def clear_screen() -> None:
    os.system("cls" if os.name == "nt" else "clear")


def term_size():
    return shutil.get_terminal_size((60, 24))


def center_pad(width: int) -> int:
    return max(0, (term_size().columns - width) // 2)


def hacker_pad() -> int:
    return center_pad(max(len(line) for line in HACKER))


def banner_pad() -> int:
    return center_pad(max(len(line) for line in ART))


def draw_hacker_frame(shift: int, first: bool) -> None:
    """Gambar hacker dengan geseran horizontal (efek goyang)."""
    if not first:
        sys.stdout.write(f"\033[{len(HACKER)}A")  # naik ke awal gambar
    pad = " " * (hacker_pad() + shift)
    for line in HACKER:
        sys.stdout.write("\033[2K" + pad + f"{BOLD}{fg(HACKER_COLOR)}{line}{RESET}\n")
    sys.stdout.flush()


def shake(delay: float = 0.12) -> None:
    """Gambar hacker bergeser kiri-kanan lalu berhenti di tengah."""
    shifts = [0, 1, 2, 3, 2, 1, 0, 1, 2, 1, 0]
    for i, s in enumerate(shifts):
        draw_hacker_frame(s, first=(i == 0))
        time.sleep(delay)


def glitch_line(line: str, intensity: float) -> str:
    """Acak sebagian karakter dan geser baris secara horizontal."""
    out = []
    for ch in line:
        if ch != " " and random.random() < intensity:
            out.append(f"{fg(random.choice(GLITCH_COLORS))}{random.choice(GLITCH_CHARS)}{RESET}")
        else:
            out.append(ch)
    shift = random.choice([0, 0, 0, 2, 4, -2]) if intensity > 0.2 else 0
    text = "".join(out)
    if shift > 0:
        return " " * shift + text
    return text


def glitch_intro(frames: int = 14, delay: float = 0.06) -> None:
    """Animasi glitch lalu stabil ke bentuk asli, semua di tengah."""
    n = len(ART)
    pad = " " * banner_pad()
    for step in range(frames):
        intensity = max(0.0, 0.5 * (1 - step / frames)) + random.random() * 0.1
        if step > 0:
            sys.stdout.write(f"\033[{n}A")  # naik ke awal banner
        for line in ART:
            sys.stdout.write("\033[2K" + pad + glitch_line(line, intensity) + "\n")
        sys.stdout.flush()
        time.sleep(delay)
    # frame terakhir: bentuk asli dengan warna gradasi
    sys.stdout.write(f"\033[{n}A")
    for i, line in enumerate(ART):
        sys.stdout.write("\033[2K" + pad + f"{BOLD}{fg(CLEAN_COLORS[i])}{line}{RESET}\n")
    sys.stdout.flush()


def typewriter(text: str, delay: float = 0.03) -> None:
    for ch in text:
        sys.stdout.write(ch)
        sys.stdout.flush()
        time.sleep(delay)
    print()


# ---------- Kotak output ----------

class Box:
    """Kotak tetap di layar. Isinya bergerak ke atas, terminal di luar kotak tidak ikut bergerak."""

    def __init__(self, top: int, height: int, width: int):
        self.top = top
        self.height = height
        self.width = width
        self.left = center_pad(width) + 1  # kolom 1-based
        self.inner = height - 2
        self.lines: list[str] = []

    def add(self, text: str = "") -> None:
        if not text:
            self.lines.append("")
            return
        self.lines.extend(textwrap.wrap(text, self.width - 4) or [""])

    def render(self) -> None:
        w = self.width
        title = " SOPAR TERMINAL "
        top_line = "╔══" + title + "═" * max(0, w - 4 - len(title) - 0) + "╗"
        top_line = top_line[:w]
        out = [f"\033[{self.top};1H\033[J"]  # bersihkan sisa tampilan lama di bawah
        out.append(f"\033[{self.top};{self.left}H{fg(BORDER_COLOR)}{top_line}{RESET}")
        visible = self.lines[-self.inner:]
        visible += [""] * (self.inner - len(visible))
        for i, text in enumerate(visible):
            r = self.top + 1 + i
            out.append(
                f"\033[{r};{self.left}H\033[2K{fg(BORDER_COLOR)}║{RESET} "
                f"{fg(TEXT_COLOR)}{text.ljust(w - 4)}{RESET} {fg(BORDER_COLOR)}║{RESET}"
            )
        bottom = self.top + self.height - 1
        out.append(f"\033[{bottom};{self.left}H{fg(BORDER_COLOR)}╚{'═' * (w - 2)}╝{RESET}")
        sys.stdout.write("".join(out))
        sys.stdout.flush()

    def ask(self, label: str) -> str:
        self.render()
        row = self.top + self.height - 2  # baris dalam kotak paling bawah
        sys.stdout.write(f"\033[{row};{self.left}H\033[2K{fg(BORDER_COLOR)}║{RESET} "
                         f"{fg(TEXT_COLOR)}{BOLD}{label}{RESET}")
        sys.stdout.write(SHOW_CURSOR)
        sys.stdout.flush()
        answer = input().strip()
        sys.stdout.write(HIDE_CURSOR)
        self.lines.append(f"{label}{answer}")
        return answer

    def type_line(self, text: str, delay: float = 0.015) -> None:
        """Ketik satu baris karakter demi karakter, seperti proses sungguhan."""
        self.lines.append("")
        for i in range(1, len(text) + 1):
            self.lines[-1] = text[:i]
            self.render()
            time.sleep(delay)

    def step(self, text: str, pause: float = 0.25) -> None:
        self.type_line(text)
        time.sleep(pause)

    def reveal(self, pw: str) -> None:
        """Efek password acak yang perlahan 'terpecahkan' karakter demi karakter."""
        pool = string.ascii_letters + string.digits + "!@#$%^&*"
        shown = [random.choice(pool) for _ in pw]
        self.lines.append("")
        for i in range(len(pw)):
            for _ in range(3):
                shown[i] = random.choice(pool)
                self.lines[-1] = "PASS: " + "".join(shown)
                self.render()
                time.sleep(0.04)
            shown[i] = pw[i]
        self.lines[-1] = f"PASS: {pw}"
        self.render()

    def stream(self, prefix: str, text: str, delay: float = 0.015) -> None:
        """Tulis jawaban kata demi kata, selalu dibungkus rapi di dalam kotak."""
        start = len(self.lines)
        self.lines.append("")
        acc = ""
        for word in text.replace("\n", " ").split(" "):
            acc = f"{acc} {word}" if acc else word
            self.lines[start:] = textwrap.wrap(prefix + acc, self.width - 4) or [""]
            self.render()
            time.sleep(delay)

    def finish(self, text: str) -> None:
        self.add(text)
        self.render()
        sys.stdout.write(f"\033[{self.top + self.height};1H\n")
        sys.stdout.flush()


# ---------- Password ----------

def generate_password(length: int = 16) -> str:
    """Password acak yang aman, minimal satu huruf kecil, besar, angka, dan simbol."""
    lower, upper = string.ascii_lowercase, string.ascii_uppercase
    digits, symbols = string.digits, "!@#$%^&*-_=+?"
    all_chars = lower + upper + digits + symbols
    while True:
        pw = "".join(secrets.choice(all_chars) for _ in range(length))
        if (any(c in lower for c in pw) and any(c in upper for c in pw)
                and any(c in digits for c in pw) and any(c in symbols for c in pw)):
            return pw


def save_password(pw: str) -> None:
    stamp = datetime.datetime.now().strftime("%Y-%m-%d %H:%M:%S")
    with open(LOG_FILE, "a", encoding="utf-8") as f:
        f.write(f"[{stamp}] {pw}\n")


def menu_generator(box: Box) -> None:
    raw = box.ask("Panjang password [16]: ")
    try:
        length = int(raw) if raw else 16
    except ValueError:
        length = 16
    length = max(8, min(length, 128))

    box.step(f"[*] inisialisasi RNG secrets ...")
    box.step(f"[*] membangun charset (a-z A-Z 0-9 simbol)")
    box.step(f"[*] mengacak {length} karakter ...")
    pw = generate_password(length)
    box.step("[*] verifikasi: huruf kecil ........ OK")
    box.step("[*] verifikasi: huruf besar ........ OK")
    box.step("[*] verifikasi: angka .............. OK")
    box.step("[*] verifikasi: simbol ............. OK")
    box.reveal(pw)
    save_password(pw)
    box.step(f"[+] menyimpan ke passwordlog.txt ... OK")
    box.step("[+] selesai. password siap dipakai.", pause=0.1)
    box.add()


API_BASE = "https://api.deploy.com/api/v1"
AI_MODEL = "deepseek-ai/deepseek-v4.1-flash-1017"
HISTORY_TURNS = 8  # hanya N pesan terakhir yang dikirim ulang ke AI

AI_SYSTEM = (
    "Kamu asisten AI yang ringkas dan membantu. Jawab dalam bahasa yang sama dengan pengguna. "
    "Kamu berjalan di Termux di HP pengguna dan BISA menjalankan perintah shell sendiri: "
    "tulis perintah di blok ```sh, lalu perintah itu langsung dijalankan dan hasilnya dikirim balik "
    "kepadamu dalam pesan [hasil perintah]. Kamu boleh lanjut dengan perintah berikutnya berdasarkan hasilnya. "
    "Jangan pernah bilang kamu tidak bisa menjalankan perintah."
)
MAX_COMMAND_ROUNDS = 6  # batas putaran perintah per pertanyaan


def ai_chat(api_key: str, messages: list) -> str:
    """Kirim riwayat chat ke endpoint OpenAI-compatible dan ambil jawabannya."""
    body = json.dumps({"model": AI_MODEL, "messages": messages}).encode("utf-8")
    req = urllib.request.Request(
        API_BASE + "/chat/completions",
        data=body,
        headers={"Authorization": f"Bearer {api_key}", "Content-Type": "application/json"},
        method="POST",
    )
    with urllib.request.urlopen(req, timeout=90) as resp:
        data = json.loads(resp.read().decode("utf-8"))
    return data["choices"][0]["message"]["content"].strip()


KEY_FILE = os.path.join(os.path.dirname(os.path.abspath(__file__)), "apikey.txt")


def read_saved_key() -> str:
    try:
        with open(KEY_FILE, encoding="utf-8") as f:
            return f.read().strip()
    except OSError:
        return ""


def save_key(key: str) -> None:
    with open(KEY_FILE, "w", encoding="utf-8") as f:
        f.write(key + "\n")
    try:
        os.chmod(KEY_FILE, 0o600)  # hanya pemilik file yang bisa membaca
    except OSError:
        pass


def prompt_secret(box: Box, label: str) -> str:
    box.render()
    row = box.top + box.height - 2
    sys.stdout.write(f"\033[{row};{box.left}H\033[2K{fg(BORDER_COLOR)}║{RESET} "
                     f"{fg(TEXT_COLOR)}{BOLD}{label}{RESET}")
    sys.stdout.write(SHOW_CURSOR)
    sys.stdout.flush()
    key = getpass.getpass("")  # input disembunyikan
    sys.stdout.write(HIDE_CURSOR)
    return key.strip()


def get_api_key(box: Box) -> str:
    # Prioritas: environment variable, lalu key yang tersimpan, lalu minta input
    env_key = os.environ.get("SOPAR_API_KEY", "").strip()
    if env_key:
        return env_key
    saved = read_saved_key()
    if saved:
        return saved
    key = prompt_secret(box, "API key: ")
    if key:
        save_key(key)
        box.add("[+] API key disimpan. tidak perlu diisi lagi.")
    return key


def menu_set_key(box: Box) -> None:
    key = prompt_secret(box, "API key baru: ")
    if not key:
        box.add("[!] dibatalkan, key lama tetap dipakai.")
    else:
        save_key(key)
        box.add("[+] API key baru tersimpan.")
    box.add()


def clean_markdown(text: str) -> str:
    """Buang penanda markdown supaya tampil seperti teks biasa di terminal."""
    text = re.sub(r"```[a-zA-Z]*\n?", "", text)
    text = re.sub(r"\*\*(.+?)\*\*", r"\1", text)
    text = re.sub(r"__(.+?)__", r"\1", text)
    text = re.sub(r"`([^`]+)`", r"\1", text)
    text = re.sub(r"^#+\s*", "", text, flags=re.M)
    text = re.sub(r"^\s*[*]\s+", "- ", text, flags=re.M)
    return text.strip()


def resolve_key() -> str:
    env_key = os.environ.get("SOPAR_API_KEY", "").strip()
    if env_key:
        return env_key
    saved = read_saved_key()
    if saved:
        return saved
    key = getpass.getpass(f"{DIM}API key:{RESET} ").strip()
    if key:
        save_key(key)
        print(f"{DIM}• API key disimpan. tidak perlu diisi lagi.{RESET}\n")
    return key


def stream_reply(text: str, delay: float = 0.012) -> None:
    """Tulis jawaban kata demi kata dengan indent gaya Codex."""
    width = max(20, term_size().columns - 2)
    sys.stdout.write(f"{fg(46)}•{RESET} ")
    col = 2
    for token in re.split(r"(\s+)", text):
        if not token:
            continue
        if token.isspace():
            if "\n" in token:
                sys.stdout.write("\n  ")
                col = 2
            else:
                sys.stdout.write(" ")
                col += 1
            continue
        if col + len(token) > width:
            sys.stdout.write("\n  ")
            col = 2
        sys.stdout.write(token)
        col += len(token)
        sys.stdout.flush()
        time.sleep(delay)
    sys.stdout.write("\n")
    sys.stdout.flush()


def run_proposed(cmd: str) -> str:
    """Jalankan perintah di Termux dan kembalikan outputnya."""
    print(f"{fg(226)}⚠ menjalankan:{RESET}")
    for line in cmd.splitlines():
        print(f"  {fg(51)}$ {line}{RESET}")
    try:
        p = subprocess.run(cmd, shell=True, capture_output=True, text=True,
                           timeout=120, stdin=subprocess.DEVNULL)
        out = (p.stdout + p.stderr).rstrip()
    except subprocess.TimeoutExpired:
        out = "[timeout: lebih dari 120 detik]"
    print(f"{DIM}{out or '(tidak ada output)'}{RESET}\n")
    return out


def ask_with_spinner(key: str, messages: list):
    """Panggil AI sambil menampilkan spinner. Kembalikan (jawaban, error)."""
    result: dict = {}

    def worker():
        try:
            result["reply"] = ai_chat(key, messages)
        except Exception as exc:  # jangan tampilkan kunci di pesan error
            result["error"] = type(exc).__name__

    t = threading.Thread(target=worker, daemon=True)
    t.start()
    start = time.time()
    i = 0
    frames = "⠋⠙⠹⠸⠼⠴⠦⠧⠇⠏"
    while t.is_alive():
        secs = int(time.time() - start)
        sys.stdout.write(f"\r{fg(46)}{frames[i % len(frames)]}{RESET} {DIM}Working ({secs}s • /exit){RESET}\033[K")
        sys.stdout.flush()
        i += 1
        time.sleep(0.1)
    sys.stdout.write("\r\033[K")
    sys.stdout.flush()
    return result.get("reply"), result.get("error")


def chat_plain() -> None:
    """Chat gaya Codex: layar penuh, tanpa kotak isi, pesan pakai › dan •."""
    clear_screen()
    w = min(term_size().columns - 2, 60)

    def hline(text: str) -> str:
        return f"│{text.ljust(w - 2)[:w - 2]}│"

    print(f"{DIM}╭{'─' * (w - 2)}╮{RESET}")
    print(f"{DIM}{hline('')}{RESET}")
    print(f"{DIM}{hline(' >_ SOPAR')}{RESET}")
    print(f"{DIM}{hline(f' model:  {AI_MODEL}')}{RESET}")
    print(f"{DIM}{hline(' /exit untuk keluar')}{RESET}")
    print(f"{DIM}╰{'─' * (w - 2)}╯{RESET}")
    print()

    key = resolve_key()
    if not key:
        print(f"{DIM}API key kosong. keluar.{RESET}")
        return

    history = [{"role": "system", "content": AI_SYSTEM}]
    while True:
        try:
            text = input(f"{BOLD}› {RESET}").strip()
        except EOFError:
            return
        if not text:
            continue
        if text.lower() in ("/exit", "exit", "/keluar"):
            print(f"{DIM}sampai jumpa.{RESET}")
            return
        history.append({"role": "user", "content": text})

        # Loop: AI bisa menjalankan perintah, lalu melihat hasilnya dan lanjut.
        for _ in range(MAX_COMMAND_ROUNDS):
            reply, err = ask_with_spinner(key, [history[0]] + history[1:][-HISTORY_TURNS:])
            if err:
                print(f"{fg(226)}• gagal: {err}{RESET}\n")
                break
            history.append({"role": "assistant", "content": reply})
            stream_reply(clean_markdown(reply))
            cmds = [c.strip() for c in re.findall(r"```(?:sh|bash)\n(.*?)```", reply, flags=re.S) if c.strip()]
            if not cmds:
                break
            outputs = []
            for cmd in cmds:
                out = run_proposed(cmd)
                outputs.append(f"$ {cmd}\n{out}")
            history.append({"role": "user", "content": "[hasil perintah]\n" + "\n\n".join(outputs)})
        print()


def menu_loop(box: Box) -> None:
    box.add("=== MENU ===")
    box.add("[1] Generator password")
    box.add("[2] AI chat")
    box.add("[3] Set API key")
    box.add("[0] Keluar")
    box.add()
    while True:
        pilih = box.ask("root@sopar:~# ")
        if pilih == "1":
            menu_generator(box)
        elif pilih == "2":
            chat_plain()
            return
        elif pilih == "3":
            menu_set_key(box)
        elif pilih == "0":
            box.step("[*] menutup sesi ...", pause=0.2)
            box.finish("[+] logout. sampai jumpa, hacker.")
            return
        else:
            box.add("[!] perintah tidak dikenal.")
            box.add()


def main() -> None:
    clear_screen()
    sys.stdout.write(HIDE_CURSOR)
    try:
        print()
        # 1. Logo hacker bergoyang di paling atas
        shake()
        print()
        # 2. Nama sopar besar di tengah, bergetar lalu stabil
        glitch_intro()
        print()
        # 3. Tampilan ala Linux
        typewriter(f"{fg(46)}root@sopar{RESET}:{fg(82)}~{RESET}# ./start.sh")
        typewriter(f"  {DIM}[ OK ]{RESET} sistem online")
        typewriter(f"  {DIM}[ OK ]{RESET} target: {BOLD}sopar{RESET}")
        # 4. Gelar di bawahnya
        gelar = random.choice(GELAR)
        typewriter(f"  {fg(226)}>{RESET} gelar: {fg(201)}{BOLD}{gelar}{RESET}")
        print()
    finally:
        sys.stdout.write(SHOW_CURSOR)
        sys.stdout.flush()

    # Kotak mulai tepat di bawah header dan tidak melewati layar
    cols, rows = term_size()
    top = HEADER_ROWS + 1
    height = max(MIN_BOX_HEIGHT, rows - top)
    box = Box(top=top, height=height, width=min(cols - 2, 52))
    sys.stdout.write(HIDE_CURSOR)
    try:
        menu_loop(box)
    finally:
        sys.stdout.write(SHOW_CURSOR)
        sys.stdout.flush()


if __name__ == "__main__":
    try:
        main()
    except (KeyboardInterrupt, EOFError):
        sys.stdout.write(SHOW_CURSOR + f"\n{DIM}Sampai jumpa!{RESET}\n")
