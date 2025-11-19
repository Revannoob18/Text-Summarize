// TextSummarizer - algoritma ringkasan teks ekstraktif sederhana berbasis frekuensi kata

// Elemen-elemen DOM utama
const inputTextEl = document.getElementById("inputText");
const summaryLengthEl = document.getElementById("summaryLength");
const languageSelectEl = document.getElementById("languageSelect");
const summarizeBtn = document.getElementById("summarizeBtn");
const resetBtn = document.getElementById("resetBtn");
const copyBtn = document.getElementById("copyBtn");
const downloadBtn = document.getElementById("downloadBtn");
const loadingIndicator = document.getElementById("loadingIndicator");
const summaryOutputEl = document.getElementById("summaryOutput");
const messageEl = document.getElementById("message");
const originalWordCountEl = document.getElementById("originalWordCount");
const summaryWordCountEl = document.getElementById("summaryWordCount");

// Daftar stopwords bahasa Inggris sederhana
const STOPWORDS_EN = new Set([
    "a", "an", "the", "and", "or", "but", "if", "while", "of", "to", "in", "on", "for", "with", "as", "by", "from", "is", "are", "was", "were", "be", "been", "this", "that", "these", "those", "it", "its", "at", "about", "into", "than", "then", "so", "such", "their", "there", "here", "can", "will", "just"
]);

// Daftar stopwords bahasa Indonesia sederhana
const STOPWORDS_ID = new Set([
    "yang", "dan", "atau", "dengan", "dari", "di", "ke", "pada", "untuk", "adalah", "ialah", "itu", "ini", "sebagai", "dalam", "karena", "jadi", "bahwa", "juga", "lebih", "kurang", "agar", "bagi", "para", "dapat", "akan", "telah", "sudah", "belum", "masih", "bukan", "tidak", "oleh", "antara", "maka", "pun"
]);

/**
 * Mendeteksi bahasa dominan secara sangat sederhana berdasarkan kemunculan kata umum.
 */
function detectLanguage(text) {
    const normalized = normalizeText(text);
    const words = normalized.split(" ");
    let scoreId = 0;
    let scoreEn = 0;

    for (const w of words) {
        if (STOPWORDS_ID.has(w)) scoreId++;
        if (STOPWORDS_EN.has(w)) scoreEn++;
    }

    if (scoreId > scoreEn) return "id";
    if (scoreEn > scoreId) return "en";
    return "id"; // default sederhana
}

/**
 * Membersihkan teks: ubah ke huruf kecil dan hapus tanda baca dasar.
 * Tidak menghapus titik (.) karena diperlukan untuk memisahkan kalimat.
 */
function normalizeText(text) {
    return text
        .toLowerCase()
        .replace(/[!,?\"'`“”‘’;:()\[\]{}<>\/_\\|-]+/g, " ")
        .replace(/\s+/g, " ")
        .trim();
}

/**
 * Memecah teks menjadi kalimat-kalimat sederhana.
 * Menggunakan titik, tanda tanya, dan tanda seru sebagai pemisah.
 */
function splitIntoSentences(text) {
    const rawSentences = text
        .replace(/([.!?])(\s+)(?=[A-ZÀ-ÖØ-Ý]|[0-9]|$)/g, "$1|$2")
        .split("|");

    const sentences = rawSentences
        .map((s) => s.trim())
        .filter((s) => s.length > 0);

    return sentences;
}

/**
 * Menghitung frekuensi kata penting dari teks.
 */
function getWordFrequencies(text) {
    const cleaned = normalizeText(text);
    const words = cleaned.split(" ").filter((w) => w.length > 0);
    const freqMap = new Map();

    // Tentukan bahasa yang akan dipakai untuk stopwords
    let lang = languageSelectEl.value;
    if (lang === "auto") {
        lang = detectLanguage(text);
    }

    const stopwords = lang === "en" ? STOPWORDS_EN : STOPWORDS_ID;

    for (const word of words) {
        if (stopwords.has(word)) continue;
        const current = freqMap.get(word) || 0;
        freqMap.set(word, current + 1);
    }

    return freqMap;
}

/**
 * Menghitung skor setiap kalimat berdasarkan frekuensi kata penting.
 */
function scoreSentences(sentences, freqMap) {
    return sentences.map((sentence, index) => {
        const normalized = normalizeText(sentence);
        const words = normalized.split(" ").filter((w) => w.length > 0);
        let score = 0;

        for (const word of words) {
            score += freqMap.get(word) || 0;
        }

        return { index, sentence, score };
    });
}

/**
 * Memilih kalimat dengan skor tertinggi sampai mencapai persentase target.
 * Ringkasan mempertahankan urutan kalimat asli.
 */
function selectTopSentences(scoredSentences, targetRatio) {
    const totalSentences = scoredSentences.length;
    let targetCount = Math.round(totalSentences * targetRatio);

    if (targetCount < 1) targetCount = 1;
    if (targetCount > totalSentences) targetCount = totalSentences;

    const sortedByScore = [...scoredSentences].sort((a, b) => b.score - a.score);
    const selected = sortedByScore.slice(0, targetCount);

    selected.sort((a, b) => a.index - b.index);

    return selected.map((item) => item.sentence);
}

/**
 * Menghitung jumlah kata dalam teks.
 */
function countWords(text) {
    if (!text) return 0;
    return text
        .trim()
        .replace(/\s+/g, " ")
        .split(" ")
        .filter((w) => w.length > 0).length;
}

/**
 * Menampilkan atau menyembunyikan indikator loading.
 */
function setLoading(isLoading) {
    if (isLoading) {
        loadingIndicator.classList.add("visible");
        summarizeBtn.disabled = true;
    } else {
        loadingIndicator.classList.remove("visible");
        summarizeBtn.disabled = false;
    }
}

/**
 * Menampilkan pesan status atau error pada UI.
 */
function showMessage(text, isError = false) {
    messageEl.textContent = text || "";
    messageEl.classList.toggle("message--error", Boolean(isError));
}

/**
 * Fungsi utama untuk melakukan ringkasan teks.
 */
function summarize() {
    const originalText = inputTextEl.value.trim();

    if (!originalText) {
        showMessage("Silakan masukkan teks terlebih dahulu.", true);
        return;
    }

    const sentences = splitIntoSentences(originalText);

    if (sentences.length < 3) {
        showMessage("Teks tidak cukup panjang. Minimal 3 kalimat untuk diringkas.", true);
        summaryOutputEl.textContent = "";
        summaryWordCountEl.textContent = "0";
        return;
    }

    showMessage("", false);
    setLoading(true);

    setTimeout(() => {
        try {
            const freqMap = getWordFrequencies(originalText);
            const scoredSentences = scoreSentences(sentences, freqMap);
            const targetRatio = parseFloat(summaryLengthEl.value) || 0.4;
            const selectedSentences = selectTopSentences(scoredSentences, targetRatio);
            const summaryText = selectedSentences.join(" ");

            summaryOutputEl.textContent = summaryText;
            updateWordCounts();

            showMessage("Ringkasan berhasil dibuat.");
        } catch (error) {
            console.error(error);
            showMessage("Terjadi kesalahan saat membuat ringkasan.", true);
        } finally {
            setLoading(false);
        }
    }, 500);
}

/**
 * Mengosongkan input, output, dan status.
 */
function resetAll() {
    inputTextEl.value = "";
    summaryOutputEl.textContent = "";
    showMessage("");
    updateWordCounts();
}

/**
 * Menyalin hasil ringkasan ke clipboard.
 */
async function copySummary() {
    const text = summaryOutputEl.textContent.trim();
    if (!text) {
        showMessage("Belum ada ringkasan untuk disalin.", true);
        return;
    }

    try {
        await navigator.clipboard.writeText(text);
        showMessage("Ringkasan disalin ke clipboard.");
    } catch (error) {
        console.error(error);
        showMessage("Gagal menyalin ringkasan.", true);
    }
}

/**
 * Mengunduh hasil ringkasan sebagai file .txt.
 */
function downloadSummary() {
    const text = summaryOutputEl.textContent.trim();
    if (!text) {
        showMessage("Belum ada ringkasan untuk diunduh.", true);
        return;
    }

    const blob = new Blob([text], { type: "text/plain;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "summary.txt";
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);

    showMessage("Ringkasan diunduh sebagai summary.txt.");
}

/**
 * Mengupdate jumlah kata asli dan ringkasan.
 */
function updateWordCounts() {
    const originalCount = countWords(inputTextEl.value);
    const summaryCount = countWords(summaryOutputEl.textContent);
    originalWordCountEl.textContent = originalCount.toString();
    summaryWordCountEl.textContent = summaryCount.toString();
}

// Event listener
summarizeBtn.addEventListener("click", summarize);
resetBtn.addEventListener("click", resetAll);
copyBtn.addEventListener("click", copySummary);
downloadBtn.addEventListener("click", downloadSummary);
inputTextEl.addEventListener("input", updateWordCounts);

// Inisialisasi awal jumlah kata saat halaman dimuat
updateWordCounts();
