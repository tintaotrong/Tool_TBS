
export enum AppTab {
  AudioToText = 'stt',
  TextToAudio = 'tts',
  ScreenRecord = 'screen',
  Converter = 'converter',
  Ocr = 'ocr'
}

export type UILang = 'vi' | 'en' | 'id';

export type ThemeColor = 'green' | 'blue' | 'red' | 'orange' | 'purple';
export type ThemeMode = 'light' | 'dark';
export type BackgroundType = 'default' | 'mesh' | 'abstract' | 'minimal';

export interface UIContent {
  title: string;
  subtitle: string;
  tabs: Record<AppTab, string>;
  labels: Record<string, string>;
}

export interface NewsArticle {
  category: string;
  trend: 'up' | 'down' | 'stable' | string;
  title: string;
  summary: string;
  source: string;
  url: string;
}

export const TRANSLATIONS: Record<UILang, UIContent> = {
  vi: {
    title: "DATACENTER VPTX",
    subtitle: "BỘ CÔNG CỤ PHỤC VỤ CÔNG VIỆC",
    tabs: {
      stt: "Chuyển Âm thanh",
      tts: "Đọc Văn bản",
      screen: "Quay Màn hình",
      converter: "Chuyển đổi File",
      ocr: "Quét OCR"
    },
    labels: {
      heroTitle_stt: "Trợ lý Chuyển đổi Âm thanh AI",
      heroDesc_stt: "Chuyển đổi các cuộc họp, ghi âm thành văn bản tức thì với độ chính xác vượt trội từ Gemini 3 Pro.",
      heroTitle_tts: "Trình tạo Giọng nói AI Tự nhiên",
      heroDesc_tts: "Tạo giọng đọc chuyên nghiệp, truyền cảm từ văn bản phục vụ báo cáo, thuyết trình và sáng tạo nội dung.",
      heroTitle_screen: "Ghi hình Cuộc họp thông minh",
      heroDesc_screen: "Ghi lại màn hình và tự động trích xuất nội dung thảo luận thành biên bản họp chi tiết.",
      heroTitle_ocr: "Quét & Nhận dạng Chữ AI",
      heroDesc_ocr: "Đưa ảnh hoặc PDF vào khung quét, AI đọc và trả về văn bản trong giây lát.",
      viewTable: "Dạng bảng",
      viewText: "Văn bản thuần",
      ocrDrop: "Thả ảnh hoặc PDF vào khung quét",
      ocrPaste: "hoặc nhấn Ctrl+V để dán ảnh chụp màn hình",
      ocrResult: "Văn bản nhận dạng",
      ocrPlaceholder: "Chữ đọc được từ ảnh hoặc PDF sẽ hiện ở đây...",
      heroTitle_converter: "Bộ xử lý Tài liệu Đa năng",
      heroDesc_converter: "Trích xuất và chuyển đổi PDF, hình ảnh sang Word/Excel giữ nguyên cấu trúc bảng biểu.",
      langSwitcher: "Ngôn ngữ",
      startBtn: "Bắt đầu Xử lý",
      copyBtn: "Sao chép",
      downloadBtn: "Tải xuống",
      uploadArea: "Nhấn hoặc kéo thả tài liệu vào đây",
      uploadFile: "Tải lên file",
      recordLive: "Ghi âm trực tiếp",
      transcriptionResult: "Kết quả AI Transcription",
      placeholderSTT: "Văn bản chép lời sẽ hiển thị tại đây sau khi phân tích...",
      textContent: "Nội dung văn bản",
      voiceOptions: "Tùy chọn giọng AI",
      audioOutput: "Kết quả Âm thanh AI",
      placeholderTTS: "Nhập nội dung cần chuyển đổi thành giọng nói tại đây...",
      recordingDock: "Bảng điều khiển ghi hình",
      stopSave: "DỪNG & LƯU",
      analyzeMeeting: "PHÂN TÍCH CUỘC HỌP",
      meetingTip: "Mẹo: Chọn 'Chia sẻ âm thanh' để AI có thể nghe và chép lời nội dung họp.",
      recordingWait: "Đang chờ ghi hình...",
      convStep1: "1. Tải lên tài liệu",
      convStep2: "2. Chọn định dạng",
      complete: "Hoàn tất!",
      downloadVideo: "TẢI VIDEO",
      reRecord: "Ghi lại mới",
      recordingNote: "Mẹo: Ghi âm tối đa 60 phút để AI phân tích tốt nhất. Ghi âm không tốn API, chỉ khi 'Bắt đầu xử lý' mới tính phí.",
      downloadAudio: "Tải âm thanh",
      stage_waiting: "Đang chờ",
      stage_uploading: "Đang tải file lên...",
      stage_processing: "AI đang xử lý...",
      stage_retrying: "Máy chủ bận, đang thử lại...",
      stage_done: "Xong",
      stage_error: "Lỗi",
      cancelBtn: "Hủy",
      retryBtn: "Chạy lại",
      removeBtn: "Xóa",
      downloadAll: "Tải tất cả",
      multiHint: "Kéo thả hoặc chọn nhiều file cùng lúc",
      truncatedNote: "Nội dung quá dài nên kết quả bị cắt. Hãy chia file nhỏ hơn.",
      errQuota: "Key đã hết hạn mức. Đợi một lúc hoặc dán key khác vào SET API KEY rồi chạy lại.",
      errKey: "API key không hợp lệ hoặc chưa được cấp quyền. Kiểm tra lại ở SET API KEY.",
      errBusy: "Máy chủ Gemini đang bận. Hãy chạy lại sau ít phút.",
      errTooBig: "File quá lớn hoặc quá dài. Hãy chia nhỏ file.",
      errFile: "Gemini không đọc được file này. Kiểm tra định dạng file.",
      errNetwork: "Mất kết nối mạng. Kiểm tra mạng rồi chạy lại.",
      screenRecordingNote: "Mẹo: Ghi hình tối đa 60 phút để AI phân tích tốt nhất. Việc ghi hình không tốn API, chỉ khi 'Phân tích cuộc họp' mới tính phí.",
      themeSettings: "Cài đặt Giao diện",
      themeColor: "Màu chủ đạo",
      themeMode: "Chế độ",
      background: "Hình nền",
      light: "Sáng",
      dark: "Tối",
      bg_abstract: "Abstract (Mặc định)",
      bg_mesh: "Soft Wave",
      bg_minimal: "Elegant",
      bg_default: "Modern Tech",
    }
  },
  en: {
    title: "DATACENTER VPTX",
    subtitle: "WORK PRODUCTIVITY SUITE",
    tabs: {
      stt: "Audio to Text",
      tts: "Text to Speech",
      screen: "Screen Record",
      converter: "File Converter",
      ocr: "OCR Scan"
    },
    labels: {
      heroTitle_stt: "AI Speech-to-Text Assistant",
      heroDesc_stt: "Convert meetings and recordings into instant text with superior accuracy powered by Gemini 3 Pro.",
      heroTitle_tts: "Natural AI Voice Generator",
      heroDesc_tts: "Create professional and expressive voiceovers for reports, presentations, and content creation.",
      heroTitle_screen: "Smart Meeting Recorder",
      heroDesc_screen: "Record your screen and automatically extract discussion points into detailed meeting minutes.",
      heroTitle_ocr: "AI Text Scanner",
      heroDesc_ocr: "Drop an image or PDF into the scan frame and get its text in seconds.",
      viewTable: "Table view",
      viewText: "Plain text",
      ocrDrop: "Drop an image or PDF into the frame",
      ocrPaste: "or press Ctrl+V to paste a screenshot",
      ocrResult: "Recognized text",
      ocrPlaceholder: "Text read from the image or PDF appears here...",
      heroTitle_converter: "Versatile Document Processor",
      heroDesc_converter: "Extract and convert PDF or images to Word/Excel while preserving table structures.",
      langSwitcher: "Language",
      startBtn: "Start Processing",
      copyBtn: "Copy",
      downloadBtn: "Download",
      uploadArea: "Click or drag your document here",
      uploadFile: "Upload file",
      recordLive: "Record live",
      transcriptionResult: "AI Transcription Result",
      placeholderSTT: "Transcribed text will appear here after analysis...",
      textContent: "Text content",
      voiceOptions: "AI Voice Options",
      audioOutput: "AI Audio Output",
      placeholderTTS: "Enter the content you want to convert to speech here...",
      recordingDock: "Recording Control Dock",
      stopSave: "STOP & SAVE",
      analyzeMeeting: "ANALYZE MEETING",
      meetingTip: "Tip: Select 'Share audio' so the AI can hear and transcribe the meeting content.",
      recordingWait: "Waiting for recording...",
      convStep1: "1. Upload document",
      convStep2: "2. Select format",
      complete: "Complete!",
      downloadVideo: "DOWNLOAD VIDEO",
      reRecord: "Record new",
      recordingNote: "Tip: Record up to 60 minutes for best AI analysis. Recording is free; API tokens are only used when you click 'Start Processing'.",
      downloadAudio: "Download Audio",
      stage_waiting: "Waiting",
      stage_uploading: "Uploading file...",
      stage_processing: "AI is processing...",
      stage_retrying: "Server busy, retrying...",
      stage_done: "Done",
      stage_error: "Error",
      cancelBtn: "Cancel",
      retryBtn: "Run again",
      removeBtn: "Remove",
      downloadAll: "Download all",
      multiHint: "Drop or choose several files at once",
      truncatedNote: "The content is too long, so the result was cut off. Split the file into smaller parts.",
      errQuota: "This key is out of quota. Wait a while or paste another key in SET API KEY, then run again.",
      errKey: "The API key is invalid or not allowed. Check SET API KEY.",
      errBusy: "Gemini servers are busy. Try again in a few minutes.",
      errTooBig: "The file is too large or too long. Split it into smaller parts.",
      errFile: "Gemini could not read this file. Check the file format.",
      errNetwork: "Network connection lost. Check your network and run again.",
      screenRecordingNote: "Tip: Record up to 60 minutes for best AI analysis. Recording is free; API tokens are only used when you click 'Analyze Meeting'.",
      themeSettings: "Theme Settings",
      themeColor: "Primary Color",
      themeMode: "Mode",
      background: "Background",
      light: "Light",
      dark: "Dark",
      bg_abstract: "Abstract (Default)",
      bg_mesh: "Soft Wave",
      bg_minimal: "Elegant",
      bg_default: "Modern Tech",
    }
  },
  id: {
    title: "DATACENTER VPTX",
    subtitle: "SUITE PRODUKTIVITAS KERJA",
    tabs: {
      stt: "Suara ke Teks",
      tts: "Teks ke Suara",
      screen: "Rekam Layar",
      converter: "Konverter File",
      ocr: "Pindai OCR"
    },
    labels: {
      heroTitle_stt: "Asisten Suara ke Teks AI",
      heroDesc_stt: "Ubah rapat dan rekaman menjadi teks instan dengan akurasi tinggi yang didukung oleh Gemini 3 Pro.",
      heroTitle_tts: "Generator Suara AI Alami",
      heroDesc_tts: "Buat sulih suara profesional dan ekspresif untuk laporan, presentasi, dan pembuatan konten.",
      heroTitle_screen: "Perekam Rapat Cerdas",
      heroDesc_screen: "Rekam layar Anda dan secara otomatis mengekstrak poin diskusi menjadi risalah rapat yang mendetail.",
      heroTitle_ocr: "Pemindai Teks AI",
      heroDesc_ocr: "Masukkan gambar atau PDF ke bingkai pindai dan dapatkan teksnya dalam hitungan detik.",
      viewTable: "Tampilan tabel",
      viewText: "Teks biasa",
      ocrDrop: "Letakkan gambar atau PDF di bingkai",
      ocrPaste: "atau tekan Ctrl+V untuk menempel tangkapan layar",
      ocrResult: "Teks yang dikenali",
      ocrPlaceholder: "Teks dari gambar atau PDF akan muncul di sini...",
      heroTitle_converter: "Prosesor Dokumen Serbaguna",
      heroDesc_converter: "Ekstrak dan ubah PDF atau gambar ke Word/Excel dengan tetap menjaga struktur tabel.",
      langSwitcher: "Bahasa",
      startBtn: "Mulai Proses",
      copyBtn: "Salin",
      downloadBtn: "Unduh",
      uploadArea: "Klik atau seret dokumen Anda di sini",
      uploadFile: "Unggah file",
      recordLive: "Rekam langsung",
      transcriptionResult: "Hasil Transkripsi AI",
      placeholderSTT: "Teks transkripsi akan muncul di sini setelah analisis...",
      textContent: "Konten teks",
      voiceOptions: "Opsi Suara AI",
      audioOutput: "Output Audio AI",
      placeholderTTS: "Masukkan konten yang ingin Anda ubah menjadi ucapan di sini...",
      recordingDock: "Dock Kontrol Rekaman",
      stopSave: "BERHENTI & SIMPAN",
      analyzeMeeting: "ANALISIS RAPAT",
      meetingTip: "Tips: Pilih 'Bagikan audio' agar AI dapat mendengar dan mentranskrip konten rapat.",
      recordingWait: "Menunggu rekaman...",
      convStep1: "1. Unggah dokumen",
      convStep2: "2. Pilih format",
      complete: "Selesai!",
      downloadVideo: "UNDUH VIDEO",
      reRecord: "Rekam baru",
      recordingNote: "Tips: Rekam hingga 60 menit untuk analisis AI terbaik. Perekaman gratis; token API hanya digunakan saat Anda mengklik 'Mulai Proses'.",
      downloadAudio: "Unduh Audio",
      stage_waiting: "Menunggu",
      stage_uploading: "Mengunggah file...",
      stage_processing: "AI sedang memproses...",
      stage_retrying: "Server sibuk, mencoba lagi...",
      stage_done: "Selesai",
      stage_error: "Gagal",
      cancelBtn: "Batal",
      retryBtn: "Jalankan lagi",
      removeBtn: "Hapus",
      downloadAll: "Unduh semua",
      multiHint: "Seret atau pilih beberapa file sekaligus",
      truncatedNote: "Konten terlalu panjang sehingga hasil terpotong. Bagi file menjadi lebih kecil.",
      errQuota: "Kuota key ini habis. Tunggu sebentar atau tempel key lain di SET API KEY, lalu jalankan lagi.",
      errKey: "API key tidak valid atau tidak diizinkan. Periksa SET API KEY.",
      errBusy: "Server Gemini sedang sibuk. Coba lagi beberapa menit.",
      errTooBig: "File terlalu besar atau terlalu panjang. Bagi menjadi lebih kecil.",
      errFile: "Gemini tidak dapat membaca file ini. Periksa format file.",
      errNetwork: "Koneksi jaringan terputus. Periksa jaringan lalu jalankan lagi.",
      screenRecordingNote: "Tips: Rekam hingga 60 menit untuk analisis AI terbaik. Perekaman gratis; token API hanya digunakan saat Anda mengklik 'Analisis Rapat'.",
      themeSettings: "Pengaturan Tema",
      themeColor: "Warna Utama",
      themeMode: "Mode",
      background: "Latar Belakang",
      light: "Terang",
      dark: "Gelap",
      bg_abstract: "Abstract (Default)",
      bg_mesh: "Soft Wave",
      bg_minimal: "Elegant",
      bg_default: "Modern Tech",
    }
  }
};

export interface VoiceOption {
  name: string;
  label: string;
  gender: 'Nam' | 'Nữ';
  tone: string;
  description: string;
  languages: string[];
  recommendedFor: string[];
}

export const VOICE_OPTIONS: VoiceOption[] = [
  { 
    name: 'Puck', 
    label: 'Puck (Nam, Ấm áp)', 
    gender: 'Nam',
    tone: 'Nhẹ nhàng, Truyền cảm',
    description: 'Giọng nam trầm ấm, phát âm cực chuẩn.',
    languages: ['vi', 'en'],
    recommendedFor: ['vi']
  },
  { 
    name: 'Charon', 
    label: 'Charon (Nam, Đĩnh đạc)', 
    gender: 'Nam',
    tone: 'Trầm, Chuyên nghiệp',
    description: 'Giọng nam dày, uy tín. Rất tốt cho tin tức.',
    languages: ['vi', 'en'],
    recommendedFor: ['bao-cao']
  },
  { 
    name: 'Kore', 
    label: 'Kore (Nữ, Thanh tao)', 
    gender: 'Nữ',
    tone: 'Bình tĩnh, Rõ ràng',
    description: 'Giọng nữ êm dịu. Phù hợp cho tiếng Anh và tiếng Indo.',
    languages: ['en', 'id'],
    recommendedFor: ['id']
  },
  { 
    name: 'Zephyr', 
    label: 'Zephyr (Nữ, Sang trọng)', 
    gender: 'Nữ',
    tone: 'Dịu dàng, Tự nhiên',
    description: 'Giọng nữ quốc tế, phát âm tiếng Anh tự nhiên.',
    languages: ['en', 'vi'],
    recommendedFor: ['en']
  },
];

export const LANGUAGES = [
  { id: 'vi', label: 'Tiếng Việt', flag: '🇻🇳' },
  { id: 'en', label: 'English', flag: '🇺🇸' },
  { id: 'id', label: 'Bahasa Indo', flag: '🇮🇩' },
];
