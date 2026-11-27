package dev.prephub.seo;

import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Optional;

/**
 * Vietnamese landing pages for the searches learners in Vietnam actually type ("luyện thi IELTS", "đề IELTS reading"…).
 * Single source of truth: the React page shows this text, and the server puts the same text into the HTML for Google.
 */
public final class Guides {

    public record Faq(String q, String a) {
    }

    /** related: which practice items to list under the guide (EXAM:READING, EXAM:LISTENING, TASK:WRITING, TASK:SPEAKING, EXAM:TOEIC). */
    public record Guide(String slug, String lang, String title, String h1, String description, List<String> paragraphs, String related, List<Faq> faq) {
    }

    private static Guide vi(String slug, String title, String h1, String description, List<String> paragraphs, String related, List<Faq> faq) {
        return new Guide(slug, "vi", title, h1, description, paragraphs, related, faq);
    }

    private static Guide en(String slug, String title, String h1, String description, List<String> paragraphs, String related, List<Faq> faq) {
        return new Guide(slug, "en", title, h1, description, paragraphs, related, faq);
    }

    private static final Map<String, Guide> ALL = new LinkedHashMap<>();

    private static void add(Guide g) {
        ALL.put(g.slug(), g);
    }

    static {
        add(vi("luyen-thi-ielts", "Luyện thi IELTS online miễn phí — đề thi thử 4 kỹ năng có chấm điểm",
                "Luyện thi IELTS online miễn phí",
                "Luyện thi IELTS online miễn phí với đề thi thử Reading, Listening có đáp án giải thích, chấm Writing và Speaking bằng AI, lộ trình theo band điểm.",
                List.of(
                        "GoIELTS giúp bạn luyện thi IELTS ngay trên máy tính hoặc điện thoại: làm đề thi thử có bấm giờ, xem điểm band ngay sau khi nộp bài và đọc giải thích chi tiết cho từng câu hỏi.",
                        "<b>Reading và Listening:</b> mỗi đề gồm 40 câu theo đúng cấu trúc bài thi thật — True/False/Not Given, Matching Headings, điền từ, trắc nghiệm. Màn hình chia đôi: bài đọc bên trái, câu hỏi bên phải, có công cụ highlight và tra từ.",
                        "<b>Writing và Speaking:</b> viết bài Task 1, Task 2 hoặc ghi âm câu trả lời Speaking và nhận nhận xét theo 4 tiêu chí chấm điểm của IELTS. Bạn có thể yêu cầu giáo viên chấm bài khi cần ý kiến của người thật.",
                        "<b>Luyện mỗi ngày:</b> chép chính tả (dictation) để luyện nghe, video ngắn, trò chơi từ vựng B1–C2 và diễn đàn hỏi đáp về tiếng Anh và IELTS.",
                        "Hệ thống ghi lại kết quả và gợi ý bài nên luyện tiếp theo dựa trên điểm yếu của bạn, đồng thời dự đoán band điểm hiện tại theo các bài làm gần đây."),
                "ALL",
                List.of(new Faq("Luyện thi IELTS trên GoIELTS có miễn phí không?", "Có. Các đề Reading, Listening, chép chính tả, trò chơi từ vựng và diễn đàn đều miễn phí. Gói Premium mở thêm lượt chấm Writing/Speaking bằng AI không giới hạn."),
                        new Faq("Điểm band trên GoIELTS có giống điểm thi thật không?", "Điểm được quy đổi theo thang điểm IELTS phổ biến nên rất sát để tham khảo, nhưng không phải là kết quả chính thức."),
                        new Faq("Tôi nên bắt đầu từ đâu?", "Hãy làm một đề Reading và một đề Listening đầy đủ để biết band hiện tại, sau đó luyện theo gợi ý trong trang Kết quả của tôi."))));
        add(vi("de-thi-ielts-reading", "Đề thi IELTS Reading có đáp án và giải thích — làm online miễn phí",
                "Đề thi IELTS Reading có đáp án",
                "Làm đề thi IELTS Academic Reading online: 3 passage, 40 câu, 60 phút, có đáp án và giải thích chỉ rõ vị trí thông tin trong bài đọc.",
                List.of(
                        "Mỗi đề IELTS Reading trên GoIELTS mô phỏng bài thi Academic thật: 3 bài đọc, 40 câu hỏi, 60 phút. Đồng hồ đếm ngược và bài làm được tự động lưu, nên bạn có thể tiếp tục nếu lỡ đóng trang.",
                        "Sau khi nộp bài, bạn thấy ngay số câu đúng, band điểm quy đổi và lời giải thích cho từng câu — trích dẫn đúng đoạn văn chứa đáp án, rất hữu ích với dạng True/False/Not Given vốn dễ nhầm.",
                        "<b>Mẹo:</b> đọc câu hỏi trước, gạch chân từ khoá, rồi tìm từ đồng nghĩa trong bài. Với dạng Matching Headings, hãy đọc câu đầu và câu cuối của mỗi đoạn trước."),
                "EXAM:READING",
                List.of(new Faq("IELTS Reading có bao nhiêu câu?", "40 câu trong 60 phút, chia thành 3 bài đọc. Mỗi câu đúng được 1 điểm, tổng điểm được quy đổi sang band từ 0 đến 9."),
                        new Faq("Làm sao phân biệt FALSE và NOT GIVEN?", "FALSE nghĩa là bài đọc nói điều ngược lại; NOT GIVEN nghĩa là bài đọc không hề đề cập đến thông tin đó."))));
        add(vi("de-thi-ielts-listening", "Đề thi IELTS Listening online có transcript và đáp án",
                "Luyện nghe IELTS Listening online",
                "Làm đề IELTS Listening online gồm 4 phần, 40 câu, có transcript và giải thích đáp án. Luyện thêm bằng chép chính tả từng câu.",
                List.of(
                        "Bài thi IELTS Listening gồm 4 phần với độ khó tăng dần: hội thoại hằng ngày, độc thoại về chủ đề xã hội, thảo luận học thuật và một bài giảng. Các đề trên GoIELTS đi theo đúng cấu trúc này.",
                        "Sau khi làm bài, bạn được xem transcript và giải thích cho từng đáp án. Muốn nghe tốt hơn, hãy dùng chế độ <b>chép chính tả</b>: nghe từng câu, gõ lại và xem từ nào bạn nghe sai.",
                        "<b>Mẹo:</b> đọc trước câu hỏi trong thời gian cho phép, đoán loại từ cần điền (số, tên, danh từ) và chú ý chính tả — viết sai chính tả sẽ bị tính là sai."),
                "EXAM:LISTENING",
                List.of(new Faq("Bài nghe IELTS được phát mấy lần?", "Chỉ một lần trong bài thi thật. Khi luyện tập trên GoIELTS bạn có thể nghe lại sau khi nộp bài để học."),
                        new Faq("Có cần viết hoa trong Listening không?", "Không bắt buộc, nhưng tên riêng nên viết hoa cho rõ ràng. Quan trọng nhất là đúng chính tả và đúng số lượng từ cho phép."))));
        add(vi("bai-mau-ielts-writing", "Đề và bài mẫu IELTS Writing Task 1, Task 2 — chấm điểm online",
                "Luyện IELTS Writing Task 1 và Task 2",
                "Luyện viết IELTS Writing Task 1 (biểu đồ) và Task 2 (essay) với đề mới, đếm từ, bấm giờ và nhận xét theo 4 tiêu chí chấm điểm.",
                List.of(
                        "<b>Task 1</b> (20 phút, tối thiểu 150 từ) yêu cầu mô tả biểu đồ, bảng hoặc quy trình. <b>Task 2</b> (40 phút, tối thiểu 250 từ) là bài luận nêu quan điểm, thảo luận hai mặt hoặc giải quyết vấn đề.",
                        "Trên GoIELTS bạn viết bài với đồng hồ đếm giờ và bộ đếm từ, bài viết được lưu nháp tự động. Sau khi nộp, bạn nhận điểm ước tính và nhận xét cho Task Achievement, Coherence and Cohesion, Lexical Resource và Grammatical Range and Accuracy.",
                        "Cần ý kiến của người thật? Bạn có thể gửi bài cho giáo viên chấm chi tiết từng tiêu chí."),
                "TASK:WRITING",
                List.of(new Faq("Viết thiếu số từ có bị trừ điểm không?", "Có. Bài Task 1 dưới 150 từ hoặc Task 2 dưới 250 từ thường bị giới hạn điểm ở tiêu chí Task Achievement/Response."))));
        add(vi("ielts-speaking", "Luyện IELTS Speaking Part 1, 2, 3 — đề mới và chấm điểm",
                "Luyện nói IELTS Speaking",
                "Luyện IELTS Speaking Part 1, Part 2 (cue card) và Part 3 với đề theo chủ đề, ghi âm câu trả lời và nhận nhận xét về độ trôi chảy, từ vựng, ngữ pháp.",
                List.of(
                        "Bài thi Speaking kéo dài 11–14 phút gồm 3 phần: Part 1 hỏi về bản thân, Part 2 nói 2 phút theo cue card sau 1 phút chuẩn bị, Part 3 thảo luận sâu hơn về chủ đề của Part 2.",
                        "GoIELTS đọc câu hỏi như giám khảo thật, bấm giờ chuẩn bị và trả lời, chuyển giọng nói của bạn thành văn bản và nhận xét theo 4 tiêu chí: Fluency and Coherence, Lexical Resource, Grammatical Range and Accuracy, Pronunciation.",
                        "<b>Mẹo:</b> trả lời thẳng vào câu hỏi rồi mở rộng bằng lý do và ví dụ. Đừng học thuộc lòng câu trả lời — giám khảo nhận ra rất nhanh."),
                "TASK:SPEAKING",
                List.of(new Faq("Part 2 phải nói đủ 2 phút không?", "Nên nói gần đủ 2 phút. Giám khảo sẽ dừng bạn khi hết giờ; nói quá ngắn sẽ ảnh hưởng điểm Fluency."))));
        add(vi("luyen-thi-toeic", "Luyện thi TOEIC online miễn phí — Part 5 ngữ pháp có giải thích",
                "Luyện thi TOEIC online",
                "Luyện thi TOEIC Reading Part 5 online: câu hỏi ngữ pháp và từ vựng tiếng Anh thương mại có giải thích ngắn gọn cho từng câu.",
                List.of(
                        "Part 5 của bài thi TOEIC Reading kiểm tra ngữ pháp và từ vựng qua các câu chưa hoàn chỉnh. Đây là phần giúp tăng điểm nhanh nhất nếu bạn nắm chắc từ loại, giới từ và thì của động từ.",
                        "Mỗi bộ đề trên GoIELTS có bấm giờ và giải thích vì sao đáp án đúng — ví dụ khi nào dùng tính từ, khi nào dùng trạng từ, hay cấu trúc <i>neither … nor</i>."),
                "EXAM:TOEIC",
                List.of(new Faq("Mỗi câu Part 5 nên làm trong bao lâu?", "Khoảng 20–30 giây để dành thời gian cho Part 7 dài hơn."))));

        add(vi("hoc-ielts", "Học IELTS online từ đầu — lộ trình miễn phí cho người mới bắt đầu",
                "Học IELTS online từ đầu",
                "Học IELTS từ con số 0: lộ trình theo band điểm, bài học ngắn mỗi ngày, đề luyện có đáp án và chấm Writing, Speaking bằng AI — miễn phí.",
                List.of(
                        "Mới bắt đầu học IELTS? Đừng lao vào làm đề ngay. Hãy đi theo ba bước: <b>xác định trình độ</b>, <b>xây nền tảng</b> từ vựng – ngữ pháp – phát âm, rồi mới <b>luyện đề theo dạng câu hỏi</b>.",
                        "<b>Bước 1 – Biết mình đang ở đâu:</b> làm một đề Reading và một đề Listening đầy đủ trên GoIELTS. Hệ thống quy đổi ra band điểm và cho biết dạng câu hỏi nào bạn hay sai nhất.",
                        "<b>Bước 2 – Xây nền tảng (band 4.0–5.5):</b> mỗi ngày 15 phút chép chính tả để luyện tai, 10 phút trò chơi từ vựng B1–B2 và xem video ngắn về lỗi sai thường gặp. Học đều mỗi ngày hiệu quả hơn học dồn cuối tuần.",
                        "<b>Bước 3 – Luyện kỹ năng (band 5.5–7.0+):</b> luyện từng dạng bài Reading, Listening; viết Task 1 và Task 2 mỗi tuần và nhận nhận xét theo 4 tiêu chí; tập trả lời Speaking Part 1–3 với đồng hồ bấm giờ.",
                        "Trang <b>Kết quả của tôi</b> theo dõi tiến bộ, dự đoán band hiện tại và gợi ý bài nên học tiếp — giống như có một lộ trình cá nhân."),
                "ALL",
                List.of(new Faq("Mất bao lâu để từ band 4.0 lên 6.5?", "Thường khoảng 6–9 tháng nếu học đều 1–2 giờ mỗi ngày. Mỗi người khác nhau, quan trọng là luyện đều và sửa lỗi qua nhận xét."),
                        new Faq("Tự học IELTS có được không?", "Hoàn toàn có thể. GoIELTS cung cấp đề luyện, giải thích đáp án và chấm bài bằng AI; khi cần, bạn có thể gửi bài cho giáo viên chấm."),
                        new Faq("Nên học kỹ năng nào trước?", "Bắt đầu với Listening và Reading để xây vốn từ, sau đó dùng chính vốn từ đó cho Writing và Speaking."))));
        add(en("learn-ielts", "Learn IELTS online for free — study plan, practice tests and feedback",
                "Learn IELTS online for free",
                "Learn IELTS step by step: a free study plan by band score, full practice tests with explanations, and AI feedback on Writing and Speaking.",
                List.of(
                        "IELTS tests four skills — Listening, Reading, Writing and Speaking — and reports a band score from 0 to 9. Most universities ask for 6.0–7.0; many migration routes ask for 6.0–8.0 depending on the visa.",
                        "<b>1. Find your level.</b> Take one full Reading test and one full Listening test on GoIELTS. You get an estimated band immediately and see which question types cost you the most marks.",
                        "<b>2. Build the foundations.</b> Short daily habits beat long weekend sessions: 15 minutes of dictation for listening accuracy, a vocabulary game at your level (B1–C2), and a 60-second lesson on a common mistake.",
                        "<b>3. Practise by question type.</b> Work on True/False/Not Given, matching headings and gap-fills one at a time, and read the explanation for every answer — especially the ones you got right by guessing.",
                        "<b>4. Write and speak every week.</b> Write one Task 1 and one Task 2, answer a set of Speaking questions out loud, and use the feedback on the four marking criteria to choose what to fix next. A human tutor review is available when you want a second opinion."),
                "ALL",
                List.of(new Faq("Is IELTS Academic or General Training right for me?", "Academic is for university study and some professional registrations; General Training is usually for work or migration. Listening and Speaking are the same in both."),
                        new Faq("How long does it take to improve by one band?", "Often 2–3 months of regular practice, but it varies a lot by starting level and how much you practise."),
                        new Faq("Can I learn IELTS completely online?", "Yes. You can take full practice tests, get feedback on Writing and Speaking, and track your progress entirely online on GoIELTS."))));
    }

    private Guides() {
    }

    public static Optional<Guide> find(String slug) {
        return Optional.ofNullable(ALL.get(slug));
    }

    public static List<Guide> all() {
        return List.copyOf(ALL.values());
    }
}
