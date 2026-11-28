/* ==========================================================
   International Students University System — shared logic
   - i18n (English / Arabic with RTL)
   - Mock data store in localStorage (replace with your real API)
   - Authentication, role guard, inactivity timeout
   - UI helpers: header, toast, modal, badges
   ========================================================== */
(function (global) {
  'use strict';

  /* Theme (light / dark) - applied immediately to avoid a flash */
  const THEME_KEY = 'isus_theme';
  function getTheme() {
    let v = null; try { v = localStorage.getItem(THEME_KEY); } catch (e) {}
    if (v === 'dark' || v === 'light') return v;
    return window.matchMedia && matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
  }
  function applyTheme(th) { document.documentElement.setAttribute('data-theme', th); }
  applyTheme(getTheme());

  /* ------------------------------------------------------
     1. Translations  key: [English, Arabic]
     ------------------------------------------------------ */
  const D = {
    'brand': ['Student Affairs Portal', 'بوابة شؤون الطلاب'],
    'close': ['Close', 'إغلاق'],
    'cancel': ['Cancel', 'إلغاء'],
    'save': ['Save', 'حفظ'],
    'nav.home': ['Home', 'الرئيسية'],
    'nav.services': ['Services', 'الخدمات'],
    'nav.how': ['How it works', 'كيف يعمل'],
    'nav.contact': ['Contact', 'تواصل معنا'],
    'nav.signin': ['Sign in', 'تسجيل الدخول'],
    'nav.profile': ['My profile', 'ملفي الشخصي'],
    'nav.dashboard': ['Dashboard', 'لوحة التحكم'],
    'nav.logout': ['Sign out', 'تسجيل الخروج'],

    /* Home */
    'hero.badge': ['For international students', 'للطلاب الدوليين'],
    'hero.title': ['Your university services, all in one place', 'خدمات جامعتك كلها في مكان واحد'],
    'hero.sub': ['Complete your medical examination, pay enrollment, book and residency fees, and track every step online — no queues, no confusion.',
      'أنجز الفحص الطبي وسدّد رسوم القيد والكتب والإقامة وتابع كل خطوة عبر الإنترنت، دون طوابير ودون تعقيد.'],
    'hero.cta1': ['Student sign in', 'دخول الطالب'],
    'hero.cta2': ['See how it works', 'اعرف كيف يعمل'],
    'hero.card': ['My services', 'خدماتي'],
    'hero.card.sub': ['Example', 'مثال'],
    'svc.title': ['Everything you need, one click away', 'كل ما تحتاجه بضغطة واحدة'],
    'svc.sub': ['After you sign in, you will see a large button for each service. Pick one and the system shows you exactly what to do.',
      'بعد تسجيل الدخول سترى زرًا كبيرًا لكل خدمة. اختر الخدمة وسيوضح لك النظام ما عليك فعله بالتحديد.'],
    'svc.medical': ['Medical Examination', 'الفحص الطبي'],
    'svc.enrollment': ['Enrollment Fees', 'رسوم القيد'],
    'svc.book': ['Book Fees', 'رسوم الكتب'],
    'svc.residency': ['Residency Fees', 'رسوم الإقامة'],
    'svc.additional': ['Additional Fees', 'رسوم إضافية'],
    'svc.meetings': ['Meeting Notifications', 'إشعارات الاجتماعات'],
    'svc.medical.d': ['See what is required and complete your medical exam.', 'اطّلع على المطلوب وأكمل الفحص الطبي.'],
    'svc.enrollment.d': ['Print the enrollment paper, pay, sign and upload the receipt.', 'اطبع ورقة القيد وسدّد ووقّع وارفع الإيصال.'],
    'svc.book.d': ['Pay for your books on time with a printable payment paper.', 'سدّد ثمن كتبك في موعده بورقة دفع قابلة للطباعة.'],
    'svc.residency.d': ['Keep your residency status valid by paying on time.', 'حافظ على سريان إقامتك بالسداد في الموعد.'],
    'svc.additional.d': ['Any extra fees added by Student Affairs appear here.', 'تظهر هنا أي رسوم إضافية تضيفها شؤون الطلاب.'],
    'svc.meetings.d': ['Get an email whenever staff schedule a meeting with you.', 'يصلك بريد إلكتروني عند تحديد أي اجتماع معك.'],
    'how.title': ['How it works', 'كيف يعمل النظام'],
    'how.sub': ['Four simple steps from registration to a completed service.', 'أربع خطوات بسيطة من التسجيل حتى إتمام الخدمة.'],
    'how.1.t': ['Register at the faculty', 'سجّل في الكلية'],
    'how.1.d': ['Student Affairs uploads your data to the system.', 'ترفع شؤون الطلاب بياناتك على النظام.'],
    'how.2.t': ['Sign in', 'سجّل الدخول'],
    'how.2.d': ['Use your username and password to open your account.', 'استخدم اسم المستخدم وكلمة المرور لفتح حسابك.'],
    'how.3.t': ['Choose a service and print', 'اختر الخدمة واطبع'],
    'how.3.d': ['The system shows the service paper. Print it and sign it.', 'يعرض النظام ورقة الخدمة. اطبعها ووقّعها.'],
    'how.4.t': ['Upload and track', 'ارفع وتابع'],
    'how.4.d': ['Upload the signed paper or receipt and follow its status.', 'ارفع الورقة الموقعة أو الإيصال وتابع حالتها.'],
    'contact.title': ['Contact Student Affairs', 'تواصل مع شؤون الطلاب'],
    'contact.sub': ['Have a question about your account, fees or documents? Send us a message and we will reply by email.',
      'لديك سؤال عن حسابك أو الرسوم أو المستندات؟ أرسل لنا رسالة وسنرد عليك عبر البريد الإلكتروني.'],
    'c.name': ['Full name', 'الاسم الكامل'],
    'c.email': ['Email', 'البريد الإلكتروني'],
    'c.subject': ['Subject', 'الموضوع'],
    'c.message': ['Message', 'الرسالة'],
    'c.send': ['Send message', 'إرسال الرسالة'],
    'c.sent': ['Thank you! Your message was sent. We will reply soon.', 'شكرًا لك! تم إرسال رسالتك وسنرد عليك قريبًا.'],
    'c.required': ['Please fill in all fields.', 'يرجى تعبئة جميع الحقول.'],
    'c.invalid': ['Please enter a valid email address.', 'يرجى إدخال بريد إلكتروني صحيح.'],
    'c.address': ['Address', 'العنوان'],
    'c.address.v': ['Student Affairs Office, Main Building, Ground Floor', 'مكتب شؤون الطلاب، المبنى الرئيسي، الدور الأرضي'],
    'c.hours': ['Office hours', 'ساعات العمل'],
    'c.hours.v': ['Sunday – Thursday, 9:00 – 15:00', 'الأحد – الخميس، 9:00 – 15:00'],
    'c.phone': ['Phone', 'الهاتف'],
    'c.mail': ['Email', 'البريد'],
    'footer.rights': ['International Students University System', 'نظام الطلاب الدوليين الجامعي'],

    /* Sign-in gate pages */
    'gate.back': ['Back to home', 'العودة للرئيسية'],
    'gate.title.student': ['International student sign in', 'تسجيل دخول الطالب الدولي'],
    'gate.sub.student': ['Sign in to follow your services, upload your papers and see their status.', 'سجّل الدخول لمتابعة خدماتك ورفع أوراقك ومعرفة حالتها.'],
    'gate.title.staff': ['Staff sign in', 'تسجيل دخول الموظفين'],
    'gate.sub.staff': ['For Student Affairs staff only. Review student documents, fees and meetings.', 'لموظفي شؤون الطلاب فقط. راجع مستندات الطلاب والرسوم والاجتماعات.'],
    'gate.badge': ['Student Affairs · Secure access', 'شؤون الطلاب · دخول آمن'],
    'gate.title': ['Institutional Credential Verification', 'التحقق من بيانات الدخول'],
    'gate.sub': ['Authorized access portal for international students and Student Affairs staff.', 'بوابة دخول مخصصة للطلاب الدوليين وموظفي شؤون الطلاب.'],
    'gate.tab.student': ['International Student', 'طالب دولي'],
    'gate.tab.staff': ['University Staff', 'موظف الجامعة'],
    'gate.info.student': ['Please enter the National ID or Passport Number that Student Affairs registered for you at the faculty.', 'يرجى إدخال رقم الهوية الوطنية أو جواز السفر الذي سجّلته لك شؤون الطلاب في الكلية.'],
    'gate.info.staff': ['Staff access is separate from student access. Use the account issued to you by the university.', 'دخول الموظفين منفصل عن دخول الطلاب. استخدم الحساب الذي أصدرته لك الجامعة.'],
    'gate.id.label': ['National ID / Passport Number', 'رقم الهوية الوطنية / جواز السفر'],
    'gate.id.tag': ['Passport or ID accepted', 'جواز السفر أو الهوية مقبول'],
    'gate.id.ph': ['e.g. A12345678', 'مثال: A12345678'],
    'gate.id.help': ['Must match the number on your registration documents exactly.', 'يجب أن يطابق الرقم الموجود في مستندات تسجيلك تمامًا.'],
    'gate.pin.label': ['Date-of-birth PIN or Passcode', 'رمز تاريخ الميلاد أو كلمة المرور'],
    'gate.pin.ph': ['YYYYMMDD or your passcode', 'YYYYMMDD أو كلمة المرور'],
    'gate.pin.help': ['First sign-in: enter your date of birth as YYYYMMDD. After that, set your own passcode in your profile.', 'أول دخول: أدخل تاريخ ميلادك بصيغة YYYYMMDD، ثم عيّن كلمة مرورك الخاصة من ملفك الشخصي.'],
    'gate.user.label': ['Staff username', 'اسم مستخدم الموظف'],
    'gate.user.ph': ['e.g. staff01', 'مثال: staff01'],
    'gate.user.help': ['Your username was issued by the university IT office.', 'صدر اسم المستخدم من مكتب تقنية المعلومات بالجامعة.'],
    'gate.pass.label': ['Password', 'كلمة المرور'],
    'gate.pass.ph': ['Your password', 'كلمة المرور'],
    'gate.cap.title': ['Security captcha', 'رمز التحقق الأمني'],
    'gate.cap.tag': ['Anti-bot check', 'فحص ضد الروبوتات'],
    'gate.cap.ph': ['ENTER THE CODE SHOWN ABOVE', 'أدخل الرمز الظاهر أعلاه'],
    'gate.cap.refresh': ['New code', 'رمز جديد'],
    'gate.cap.audio': ['Read the code aloud', 'قراءة الرمز بصوت عالٍ'],
    'gate.submit': ['Verify Identity & Continue', 'تحقق من الهوية وتابع'],
    'gate.trouble': ['Trouble signing in? Contact the Student Affairs office.', 'مشكلة في الدخول؟ تواصل مع مكتب شؤون الطلاب.'],
    'gate.foot1': ['Encrypted connection', 'اتصال مشفّر'],
    'gate.foot2': ['Privacy-protected data', 'بيانات محمية'],
    'gate.foot3': ['Role-separated access', 'دخول منفصل حسب الدور'],
    'gate.legal': ['Authorized use only. Access attempts to this system may be logged.', 'للاستخدام المصرّح به فقط. قد تُسجَّل محاولات الدخول إلى هذا النظام.'],
    'gate.err.fields': ['Please fill in every field.', 'يرجى تعبئة جميع الحقول.'],
    'gate.err.captcha': ['The captcha code is incorrect. Try the new code.', 'رمز التحقق غير صحيح. جرّب الرمز الجديد.'],
    'gate.err.invalid': ['The details you entered do not match our records.', 'البيانات المدخلة لا تطابق سجلاتنا.'],
    'gate.err.locked': ['Too many failed attempts. Try again in', 'محاولات فاشلة كثيرة. حاول مجددًا بعد'],
    'gate.minutes': ['minute(s).', 'دقيقة.'],
    'gate.demo': ['Demo accounts (remove in production)', 'حسابات تجريبية (احذفها عند الإنتاج)'],
    'pf.firstHint': ['No passcode set yet — enter your date of birth (YYYYMMDD) as the current password.', 'لم تعيّن كلمة مرور بعد — أدخل تاريخ ميلادك (YYYYMMDD) ككلمة المرور الحالية.'],
    'db.m.created.d2': ['Give the student these sign-in details. They sign in with their ID/passport and date of birth, then set their own passcode.', 'سلّم الطالب بيانات الدخول هذه. يدخل برقم الهوية/الجواز وتاريخ الميلاد ثم يعيّن كلمة مرور خاصة به.'],
    'db.m.first': ['First-login passcode (date of birth)', 'كلمة المرور لأول دخول (تاريخ الميلاد)'],
    'db.dup': ['A student with this ID / passport number already exists.', 'يوجد طالب بنفس رقم الهوية / الجواز.'],
    'db.need': ['ID/passport number and date of birth are required — they create the student\'s login.', 'رقم الهوية/الجواز وتاريخ الميلاد مطلوبان — فهما يُنشئان دخول الطالب.'],

    /* Login */
    'login.title': ['Welcome back', 'مرحبًا بعودتك'],
    'login.sub': ['Sign in to access your services.', 'سجّل الدخول للوصول إلى خدماتك.'],
    'login.student': ['Student', 'طالب'],
    'login.staff': ['Student Affairs', 'شؤون الطلاب'],
    'login.username': ['Username', 'اسم المستخدم'],
    'login.password': ['Password', 'كلمة المرور'],
    'login.show': ['Show', 'إظهار'],
    'login.hide': ['Hide', 'إخفاء'],
    'login.forgot': ['Forgot your password?', 'نسيت كلمة المرور؟'],
    'login.submit': ['Sign in', 'دخول'],
    'login.invalid': ['Incorrect username or password.', 'اسم المستخدم أو كلمة المرور غير صحيحة.'],
    'login.expired': ['Your session expired due to inactivity. Please sign in again.', 'انتهت جلستك بسبب عدم النشاط. يرجى تسجيل الدخول مرة أخرى.'],
    'login.required': ['Enter your username and password.', 'أدخل اسم المستخدم وكلمة المرور.'],
    'login.side.t': ['Your services, without the queue.', 'خدماتك بلا طوابير.'],
    'login.side.d': ['Your account is created by Student Affairs when you register at the faculty. Use the username and password you received.',
      'تنشئ شؤون الطلاب حسابك عند تسجيلك في الكلية. استخدم اسم المستخدم وكلمة المرور اللذين استلمتهما.'],
    'login.demo': ['Demo accounts', 'حسابات تجريبية'],
    'login.reset.title': ['Reset your password', 'إعادة تعيين كلمة المرور'],
    'login.reset.d': ['Enter your username or email and we will send you a reset link.', 'أدخل اسم المستخدم أو بريدك الإلكتروني وسنرسل لك رابط إعادة التعيين.'],
    'login.reset.field': ['Username or email', 'اسم المستخدم أو البريد'],
    'login.reset.send': ['Send reset link', 'إرسال الرابط'],
    'login.reset.sent': ['If the account exists, a reset link was sent to its email.', 'إذا كان الحساب موجودًا فقد أُرسل رابط إعادة التعيين إلى بريده.'],

    /* Forgot / reset password */
    'login.forgot': ['Forgot your password?', 'نسيت كلمة المرور؟'],
    'login.reset.ok': ['Your password was changed. Please sign in with the new one.', 'تم تغيير كلمة المرور. سجّل الدخول بالكلمة الجديدة.'],
    'fg.title': ['Reset your password', 'إعادة تعيين كلمة المرور'],
    'fg.sub': ['Enter the details Student Affairs has on file and we will email you a secure reset link.', 'أدخل البيانات المسجلة لدى شؤون الطلاب وسنرسل إليك رابط إعادة تعيين آمنًا.'],
    'fg.id.student': ['National ID / Passport Number', 'الرقم القومي / رقم جواز السفر'],
    'fg.id.staff': ['Username', 'اسم المستخدم'],
    'fg.email': ['Registered email address', 'البريد الإلكتروني المسجّل'],
    'fg.send': ['Send reset link', 'إرسال رابط إعادة التعيين'],
    'fg.sent': ['If the details match an account, a reset link has been sent to its email. The link works for 30 minutes.', 'إذا طابقت البيانات حسابًا فقد أُرسل رابط إعادة التعيين إلى بريده. الرابط صالح لمدة 30 دقيقة.'],
    'fg.demo': ['Demo only (remove in production): open your reset link', 'للتجربة فقط (احذفه عند الإنتاج): افتح رابط إعادة التعيين'],
    'fg.back': ['Back to sign in', 'العودة لتسجيل الدخول'],
    'fg.mail.subject': ['Password reset requested', 'طلب إعادة تعيين كلمة المرور'],
    'fg.mail.body': ['A password reset link was sent to you. It expires in 30 minutes and works once.', 'تم إرسال رابط إعادة تعيين كلمة المرور إليك. تنتهي صلاحيته خلال 30 دقيقة ويعمل مرة واحدة.'],
    'rs.title': ['Choose a new password', 'اختر كلمة مرور جديدة'],
    'rs.sub': ['Use at least 8 characters. You will use it the next time you sign in.', 'استخدم 8 أحرف على الأقل. ستستخدمها عند تسجيل الدخول القادم.'],
    'rs.new': ['New password', 'كلمة المرور الجديدة'],
    'rs.confirm': ['Confirm new password', 'تأكيد كلمة المرور الجديدة'],
    'rs.save': ['Save new password', 'حفظ كلمة المرور الجديدة'],
    'rs.invalid': ['This reset link is invalid, expired or already used. Please request a new one.', 'رابط إعادة التعيين غير صالح أو منتهي أو مستخدم من قبل. يرجى طلب رابط جديد.'],
    'rs.request': ['Request a new link', 'طلب رابط جديد'],

    /* Notifications page */
    'nav.notifs': ['Notifications', 'الإشعارات'],
    'nt.title': ['Notifications', 'الإشعارات'],
    'nt.sub': ['Emails and updates from Student Affairs about your documents, fees and meetings.', 'رسائل وتحديثات شؤون الطلاب بخصوص مستنداتك ورسومك واجتماعاتك.'],
    'nt.unread': ['unread', 'غير مقروءة'],
    'nt.new': ['New', 'جديد'],
    'nt.markall': ['Mark all as read', 'تعليم الكل كمقروء'],
    'nt.empty': ['You have no notifications yet.', 'ليس لديك إشعارات بعد.'],
    'nt.viewall': ['View all notifications', 'عرض كل الإشعارات'],

    /* Staff: announcements + group meetings */
    'db.notifs': ['Notifications', 'الإشعارات'],
    'db.n.sub': ['Send a message to all students, one faculty or one student. It appears in their Notifications page and is emailed.', 'أرسل رسالة لكل الطلاب أو لكلية واحدة أو لطالب واحد. تظهر في صفحة الإشعارات وتُرسل بالبريد.'],
    'db.n.compose': ['New announcement', 'إعلان جديد'],
    'db.n.subject': ['Subject', 'العنوان'],
    'db.n.message': ['Message', 'الرسالة'],
    'db.n.send': ['Send announcement', 'إرسال الإعلان'],
    'db.n.history': ['Sent announcements', 'الإعلانات المرسلة'],
    'db.n.log': ['Recent emails', 'آخر الرسائل'],
    'db.n.willsend': ['This will notify', 'سيتم إشعار'],
    'db.n.students': ['student(s).', 'طالب/طالبة.'],
    'db.n.sent': ['Sent to', 'تم الإرسال إلى'],
    'db.n.norecip': ['There are no students to send to.', 'لا يوجد طلاب للإرسال إليهم.'],
    'db.aud': ['Send to', 'إرسال إلى'],
    'db.aud.student': ['A specific student', 'طالب محدد'],
    'db.aud.all': ['All students', 'كل الطلاب'],
    'db.aud.faculty': ['Faculty:', 'كلية:'],
    'db.col.audience': ['Audience', 'الفئة'],
    'db.col.recips': ['Recipients', 'المستلمون'],
    'db.col.sent': ['Sent', 'وقت الإرسال'],
    'db.col.to': ['To', 'إلى'],
    'db.col.subject': ['Subject', 'العنوان'],
    'db.m.group': ['+ Meeting for all students', '+ اجتماع لكل الطلاب'],
    'db.m.groupnote': ['Group meeting', 'اجتماع جماعي'],

    'theme.dark': ['Dark mode', 'الوضع الداكن'],
    'theme.light': ['Light mode', 'الوضع الفاتح'],
    'logo.uni': ['Kafrelsheikh University', 'جامعة كفر الشيخ'],
    'logo.fci': ['Faculty of Computers & Information', 'كلية الحاسبات والمعلومات'],

    /* Service page */
    'pf.upload.go': ['Start', 'ابدأ'],
    'pf.open.svc': ['Open', 'فتح'],
    'nav.studentSignin': ['Student sign in', 'دخول الطلاب'],
    'nav.staffSignin': ['Staff sign in', 'دخول الموظفين'],
    'hero.cta.staff': ['Staff sign in', 'دخول الموظفين'],
    'db.viewfile': ['View file', 'عرض الملف'],
    'db.download': ['Download', 'تحميل'],
    'db.nofile': ['No file content is stored for this record (it is demo data). Files uploaded from now on can be viewed here.', 'لا يوجد محتوى ملف محفوظ لهذا السجل (بيانات تجريبية). الملفات التي تُرفع من الآن يمكن عرضها هنا.'],
    'db.fileerr': ['The file could not be opened.', 'تعذّر فتح الملف.'],
    'sv.viewfile': ['View my file', 'عرض ملفي'],
    'db.s.paid': ['Paid fees', 'الرسوم المدفوعة'],
    'db.s.collected': ['collected', 'تم تحصيلها'],
    'sv.back': ['Back', 'رجوع'],
    'sv.what': ['What to do', 'ما المطلوب منك'],
    'sv.print': ['Print paper', 'طباعة الورقة'],
    'sv.upload': ['Upload signed paper / receipt', 'رفع الورقة الموقعة / الإيصال'],
    'sv.reupload': ['Upload again', 'رفع مرة أخرى'],
    'sv.choose': ['Choose file', 'اختر ملفًا'],
    'sv.view': ['Open', 'فتح'],
    'sv.s1': ['Print the paper.', 'اطبع الورقة.'],
    's2.fee': ['Pay the fees and sign the paper.', 'سدّد الرسوم ووقّع على الورقة.'],
    's2.req': ['Complete the requirement and sign the paper.', 'أتمّ المطلوب ووقّع على الورقة.'],
    'sv.s3': ['Upload the signed paper or receipt (PDF or image).', 'ارفع الورقة الموقعة أو الإيصال (PDF أو صورة).'],
    'sv.s4': ['Wait for Student Affairs to review it.', 'انتظر مراجعة شؤون الطلاب.'],
    'sv.req.medical': ['Required: blood test, chest X-ray, general check-up. Go to the university clinic (Building B, Floor 1), Sunday–Thursday, 9:00–14:00.',
      'المطلوب: تحليل دم، أشعة على الصدر، كشف عام. توجه إلى العيادة الجامعية (المبنى B، الدور الأول)، من الأحد إلى الخميس، 9:00–14:00.'],
    'sv.req.enrollment': ['Pay the enrollment fee at the faculty cashier or by bank transfer, then keep the signed paper or receipt.',
      'سدّد رسوم القيد في خزينة الكلية أو بالتحويل البنكي، ثم احتفظ بالورقة الموقعة أو الإيصال.'],
    'sv.req.book': ['Pay the book fee on time at the faculty cashier. Books are handed out after the receipt is approved.',
      'سدّد رسوم الكتب في موعدها في خزينة الكلية. تُسلَّم الكتب بعد اعتماد الإيصال.'],
    'sv.req.residency': ['Pay the residency fee so your residency status stays valid, then keep the signed paper or receipt.',
      'سدّد رسوم الإقامة لتظل إقامتك سارية، ثم احتفظ بالورقة الموقعة أو الإيصال.'],
    'sv.req.additional': ['This fee was added by Student Affairs. Pay it, sign the paper and upload the receipt.',
      'أضافت شؤون الطلاب هذه الرسوم. سدّدها ووقّع على الورقة وارفع الإيصال.'],
    'sv.msg.pending': ['Your file was uploaded and is waiting for Student Affairs to review it.', 'تم رفع ملفك وهو في انتظار مراجعة شؤون الطلاب.'],
    'sv.msg.completed': ['Approved. This service is complete — nothing more to do.', 'تم القبول. هذه الخدمة مكتملة ولا يلزمك شيء آخر.'],
    'sv.msg.rejected': ['Student Affairs rejected your file. Please upload it again.', 'رفضت شؤون الطلاب الملف. يرجى رفعه مرة أخرى.'],
    'sv.reason': ['Reason', 'السبب'],
    'sv.file': ['Uploaded file', 'الملف المرفوع'],
    'sv.date': ['Uploaded on', 'تاريخ الرفع'],
    'sv.notfound': ['Service not found.', 'الخدمة غير موجودة.'],
    'sv.paper.title': ['Service paper', 'ورقة الخدمة'],
    'sv.paper.sig': ['Student signature', 'توقيع الطالب'],
    'sv.paper.stamp': ['Student Affairs stamp', 'ختم شؤون الطلاب'],
    'sv.paper.date': ['Date', 'التاريخ'],
    'sv.paper.amount': ['Amount', 'المبلغ'],
    'sv.paper.service': ['Service', 'الخدمة'],
    'sv.popup': ['Please allow pop-ups to print the paper.', 'يرجى السماح بالنوافذ المنبثقة لطباعة الورقة.'],

    /* Statuses */
    'st.not_started': ['Not started', 'لم تبدأ'],
    'st.pending': ['Pending review', 'قيد المراجعة'],
    'st.completed': ['Completed', 'مكتملة'],
    'st.rejected': ['Rejected', 'مرفوضة'],
    'st.approved': ['Approved', 'مقبول'],

    /* Profile */
    'pf.student': ['Student', 'طالب'],
    'pf.staff': ['Student Affairs staff', 'موظف شؤون الطلاب'],
    'pf.personal': ['Personal information', 'البيانات الشخصية'],
    'pf.studentNo': ['Student number', 'الرقم الجامعي'],
    'pf.staffNo': ['Staff ID', 'الرقم الوظيفي'],
    'pf.nationality': ['Nationality', 'الجنسية'],
    'pf.passport': ['National ID / Passport', 'الهوية الوطنية / جواز السفر'],
    'pf.dob': ['Date of birth', 'تاريخ الميلاد'],
    'pf.faculty': ['Faculty', 'الكلية'],
    'pf.program': ['Program', 'البرنامج'],
    'pf.dept': ['Department', 'القسم'],
    'pf.email': ['Email', 'البريد الإلكتروني'],
    'pf.phone': ['Phone', 'الهاتف'],
    'pf.readonly': ['To correct this information, please contact Student Affairs.', 'لتصحيح هذه البيانات يرجى التواصل مع شؤون الطلاب.'],
    'pf.services': ['My services', 'خدماتي'],
    'pf.completed': ['completed', 'مكتملة'],
    'pf.upload': ['Upload signed paper', 'رفع الورقة الموقعة'],
    'pf.reupload': ['Upload again', 'رفع مرة أخرى'],
    'pf.upload.ok': ['File uploaded. Student Affairs will review it.', 'تم رفع الملف وستراجعه شؤون الطلاب.'],
    'pf.upload.bad': ['Only PDF or image files up to 5 MB are allowed.', 'المسموح فقط ملفات PDF أو صور حتى 5 ميجابايت.'],
    'pf.notifs': ['Notifications', 'الإشعارات'],
    'pf.notifs.empty': ['No notifications yet.', 'لا توجد إشعارات بعد.'],
    'pf.security': ['Change password', 'تغيير كلمة المرور'],
    'pf.cur': ['Current password', 'كلمة المرور الحالية'],
    'pf.new': ['New password', 'كلمة المرور الجديدة'],
    'pf.confirm': ['Confirm new password', 'تأكيد كلمة المرور الجديدة'],
    'pf.change': ['Update password', 'تحديث كلمة المرور'],
    'pf.pwd.ok': ['Password updated.', 'تم تحديث كلمة المرور.'],
    'pf.pwd.cur': ['Current password is incorrect.', 'كلمة المرور الحالية غير صحيحة.'],
    'pf.pwd.short': ['New password must be at least 8 characters.', 'يجب ألا تقل كلمة المرور الجديدة عن 8 أحرف.'],
    'pf.pwd.match': ['Passwords do not match.', 'كلمتا المرور غير متطابقتين.'],
    'pf.work': ['Your workload', 'عملك الحالي'],
    'pf.pending': ['Documents awaiting review', 'مستندات بانتظار المراجعة'],
    'pf.students': ['Registered students', 'الطلاب المسجلون'],
    'pf.open': ['Open dashboard', 'فتح لوحة التحكم'],
    'amount.none': ['No fee', 'بدون رسوم'],

    /* Dashboard */
    'db.menu': ['Menu', 'القائمة'],
    'db.overview': ['Overview', 'نظرة عامة'],
    'db.students': ['Students', 'الطلاب'],
    'db.review': ['Document review', 'مراجعة المستندات'],
    'db.meetings': ['Meetings', 'الاجتماعات'],
    'db.reports': ['Fee reports', 'تقارير الرسوم'],
    'db.hello': ['Welcome back', 'مرحبًا بعودتك'],
    'db.s.students': ['Registered students', 'الطلاب المسجلون'],
    'db.s.pending': ['Documents to review', 'مستندات للمراجعة'],
    'db.s.done': ['Services completed', 'خدمات مكتملة'],
    'db.s.unpaid': ['Unpaid fees', 'رسوم غير مسددة'],
    'db.recent': ['Waiting for your review', 'بانتظار مراجعتك'],
    'db.upcoming': ['Upcoming meetings', 'اجتماعات قادمة'],
    'db.none': ['Nothing here yet.', 'لا يوجد شيء هنا بعد.'],
    'db.search': ['Search by name, number, passport…', 'ابحث بالاسم أو الرقم أو الجواز…'],
    'db.f.all': ['All students', 'كل الطلاب'],
    'db.f.pending': ['With documents to review', 'لديهم مستندات للمراجعة'],
    'db.f.incomplete': ['Incomplete services', 'خدمات غير مكتملة'],
    'db.f.done': ['All services completed', 'أنجزوا كل الخدمات'],
    'db.add': ['+ Add student', '+ إضافة طالب'],
    'db.import': ['Import CSV', 'استيراد CSV'],
    'db.col.student': ['Student', 'الطالب'],
    'db.col.nat': ['Nationality', 'الجنسية'],
    'db.col.program': ['Program', 'البرنامج'],
    'db.col.progress': ['Progress', 'التقدم'],
    'db.col.review': ['To review', 'للمراجعة'],
    'db.col.actions': ['Actions', 'إجراءات'],
    'db.col.service': ['Service', 'الخدمة'],
    'db.col.file': ['File', 'الملف'],
    'db.col.date': ['Date', 'التاريخ'],
    'db.col.status': ['Status', 'الحالة'],
    'db.col.total': ['Total fees', 'إجمالي الرسوم'],
    'db.col.paid': ['Paid', 'المسدد'],
    'db.col.unpaid': ['Unpaid', 'غير المسدد'],
    'db.col.when': ['When', 'الموعد'],
    'db.col.where': ['Where', 'المكان'],
    'db.view': ['View', 'عرض'],
    'db.edit': ['Edit', 'تعديل'],
    'db.fee': ['Add fee', 'إضافة رسوم'],
    'db.meet': ['Meeting', 'اجتماع'],
    'db.approve': ['Approve', 'قبول'],
    'db.reject': ['Reject', 'رفض'],
    'db.f.pendingOnly': ['Pending', 'قيد المراجعة'],
    'db.f.allDocs': ['All uploads', 'كل المرفوعات'],
    'db.schedule': ['+ Schedule meeting', '+ تحديد اجتماع'],
    'db.export': ['Export CSV', 'تصدير CSV'],
    'db.totals': ['Totals', 'الإجماليات'],
    'db.m.addStudent': ['Add student', 'إضافة طالب'],
    'db.m.editStudent': ['Edit student', 'تعديل بيانات الطالب'],
    'db.m.fee': ['Add additional fee', 'إضافة رسوم إضافية'],
    'db.m.meet': ['Schedule a meeting', 'تحديد اجتماع'],
    'db.m.reject': ['Reject document', 'رفض المستند'],
    'db.m.created': ['Student account created', 'تم إنشاء حساب الطالب'],
    'db.m.created.d': ['Give these credentials to the student. They can change the password after signing in.', 'سلّم هذه البيانات للطالب. يمكنه تغيير كلمة المرور بعد الدخول.'],
    'db.m.temp': ['Temporary password', 'كلمة المرور المؤقتة'],
    'db.f.name': ['Full name', 'الاسم الكامل'],
    'db.f.title': ['Fee title', 'عنوان الرسوم'],
    'db.f.amount': ['Amount (USD)', 'المبلغ (دولار)'],
    'db.f.student': ['Student', 'الطالب'],
    'db.f.date': ['Date', 'التاريخ'],
    'db.f.time': ['Time', 'الوقت'],
    'db.f.place': ['Location', 'المكان'],
    'db.f.note': ['Note (optional)', 'ملاحظة (اختياري)'],
    'db.f.reason': ['Reason (sent to the student)', 'السبب (يُرسل للطالب)'],
    'db.f.required': ['Please fill in the required fields.', 'يرجى تعبئة الحقول المطلوبة.'],
    'db.toast.student': ['Student saved.', 'تم حفظ بيانات الطالب.'],
    'db.toast.email': ['Email sent to', 'تم إرسال بريد إلى'],
    'db.toast.import': ['students imported', 'طلاب تم استيرادهم'],
    'db.toast.importBad': ['No valid rows found in the CSV.', 'لم يتم العثور على صفوف صالحة في الملف.'],
    'db.csvHint': ['CSV columns: name, email, phone, nationality, passport, birth date, faculty, program', 'أعمدة CSV: الاسم، البريد، الهاتف، الجنسية، الجواز، تاريخ الميلاد، الكلية، البرنامج']
  };

  /* ------------------------------------------------------
     2. Language
     ------------------------------------------------------ */
  const LANG_KEY = 'isus_lang';
  let lang = safeGet(localStorage, LANG_KEY) || 'en';

  function safeGet(store, key) { try { return store.getItem(key); } catch (e) { return null; } }
  function safeSet(store, key, val) { try { store.setItem(key, val); } catch (e) { /* storage unavailable */ } }

  function t(key) { const p = D[key]; return p ? p[lang === 'ar' ? 1 : 0] : key; }

  function applyI18n(root) {
    root = root || document;
    document.documentElement.lang = lang;
    document.documentElement.dir = lang === 'ar' ? 'rtl' : 'ltr';
    root.querySelectorAll('[data-i18n]').forEach(function (el) { el.textContent = t(el.dataset.i18n); });
    root.querySelectorAll('[data-i18n-placeholder]').forEach(function (el) { el.placeholder = t(el.dataset.i18nPlaceholder); });
  }

  function setLang(l) {
    lang = l;
    safeSet(localStorage, LANG_KEY, l);
    applyI18n();
    renderHeader();
    fillIcons();
    document.dispatchEvent(new CustomEvent('langchange'));
  }

  /* ------------------------------------------------------
     3. Helpers
     ------------------------------------------------------ */
  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }
  const moneyFmt = new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD', maximumFractionDigits: 0 });
  function money(n) { return moneyFmt.format(n || 0); }
  function fmtDate(iso) {
    if (!iso) return '—';
    const d = new Date(iso);
    if (isNaN(d)) return iso;
    return d.toLocaleDateString(lang === 'ar' ? 'ar-EG' : 'en-GB', { day: 'numeric', month: 'short', year: 'numeric' });
  }
  function fmtDateTime(iso) {
    const d = new Date(iso);
    return isNaN(d) ? '' : fmtDate(iso) + ', ' + d.toLocaleTimeString(lang === 'ar' ? 'ar-EG' : 'en-GB', { hour: '2-digit', minute: '2-digit' });
  }
  function initials(name) {
    return String(name || '?').trim().split(/\s+/).slice(0, 2).map(function (w) { return w[0]; }).join('').toUpperCase();
  }
  function badge(status) { return '<span class="badge badge--' + esc(status) + '">' + esc(t('st.' + status)) + '</span>'; }
  function nextId(arr) { return arr.reduce(function (m, x) { return Math.max(m, x.id); }, 0) + 1; }
  function addDays(n) { const d = new Date(); d.setDate(d.getDate() + n); return d.toISOString().slice(0, 10); }
  function randomPassword() {
    const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnpqrstuvwxyz23456789';
    const arr = new Uint32Array(10);
    (global.crypto || global.msCrypto).getRandomValues(arr);
    return Array.prototype.map.call(arr, function (n) { return chars[n % chars.length]; }).join('');
  }

  /* ------------------------------------------------------
     4. Mock database (localStorage)
        In production these become API calls; passwords
        must be hashed on the server — never stored here.
     ------------------------------------------------------ */
  const DB_KEY = 'isus_db_v2';

  function seed() {
    const students = [
      { id: 1, studentNo: 'S2026001', username: 'S2026001', password: null, fullName: 'Amina Okafor', email: 'amina.okafor@example.com', phone: '+20 100 555 0101', nationality: 'Nigeria', passport: 'A12345678', dob: '2005-04-17', faculty: 'Faculty of Engineering', program: 'Computer Engineering' },
      { id: 2, studentNo: 'S2026002', username: 'S2026002', password: null, fullName: 'Yusuf Al-Hakimi', email: 'yusuf.hakimi@example.com', phone: '+20 100 555 0102', nationality: 'Yemen', passport: 'Y7788991', dob: '2004-11-02', faculty: 'Faculty of Medicine', program: 'General Medicine' },
      { id: 3, studentNo: 'S2026003', username: 'S2026003', password: null, fullName: 'Putri Wijaya', email: 'putri.wijaya@example.com', phone: '+20 100 555 0103', nationality: 'Indonesia', passport: 'C9921004', dob: '2005-01-26', faculty: 'Faculty of Pharmacy', program: 'Pharmacy' },
      { id: 4, studentNo: 'S2026004', username: 'S2026004', password: null, fullName: 'Kwame Mensah', email: 'kwame.mensah@example.com', phone: '+20 100 555 0104', nationality: 'Ghana', passport: 'G4412087', dob: '2003-08-09', faculty: 'Faculty of Commerce', program: 'Business Administration' },
      { id: 5, studentNo: 'S2026005', username: 'S2026005', password: null, fullName: 'Layla Haddad', email: 'layla.haddad@example.com', phone: '+20 100 555 0105', nationality: 'Syria', passport: 'N5560312', dob: '2005-06-30', faculty: 'Faculty of Dentistry', program: 'Dentistry' },
      { id: 6, studentNo: 'S2026006', username: 'S2026006', password: null, fullName: 'Bilal Chaudhry', email: 'bilal.chaudhry@example.com', phone: '+20 100 555 0106', nationality: 'Pakistan', passport: 'P3309876', dob: '2004-03-12', faculty: 'Faculty of Engineering', program: 'Civil Engineering' }
    ];
    const staff = [
      { id: 100, username: 'staff01', password: 'staff123', fullName: 'Mona Hassan', email: 'mona.hassan@university.example', phone: '+20 2 3555 0140', staffNo: 'SA-014', department: 'Student Affairs — International Students' }
    ];
    let up = 0;
    function U(studentId, key, status, file, daysAgo, feeId, note) {
      return { id: ++up, studentId: studentId, key: key, feeId: feeId || null, fileName: file, date: addDays(-daysAgo), status: status, note: note || '' };
    }
    const uploads = [
      U(1, 'medical', 'approved', 'medical-report.pdf', 9),
      U(1, 'enrollment', 'pending', 'enrollment-receipt.jpg', 1),
      U(2, 'medical', 'approved', 'medical-report.pdf', 12),
      U(2, 'enrollment', 'approved', 'enrollment-receipt.pdf', 10),
      U(2, 'book', 'rejected', 'book-receipt.png', 3, null, 'Receipt is blurry — please upload a clearer copy.'),
      U(3, 'medical', 'pending', 'medical-exam-signed.pdf', 2),
      U(4, 'medical', 'approved', 'medical.pdf', 15),
      U(4, 'enrollment', 'approved', 'enroll.pdf', 14),
      U(4, 'book', 'approved', 'books.pdf', 13),
      U(4, 'residency', 'approved', 'residency.pdf', 12),
      U(5, 'enrollment', 'pending', 'enrollment-paid.pdf', 0),
      U(5, 'residency', 'pending', 'residency-paid.pdf', 0)
    ];
    return {
      students: students, staff: staff, uploads: uploads,
      fees: [
        { id: 1, studentId: 1, title: 'Laboratory equipment deposit', amount: 80, due: addDays(10) },
        { id: 2, studentId: 4, title: 'Student ID card replacement', amount: 15, due: addDays(5) }
      ],
      meetings: [
        { id: 1, studentId: 2, date: addDays(3), time: '11:00', place: 'Student Affairs Office — Room 12', note: 'Please bring your original passport.' }
      ],
      outbox: [
        { id: 1, to: 'yusuf.hakimi@example.com', subject: 'Meeting scheduled with Student Affairs', body: 'A meeting was scheduled for ' + addDays(3) + ' at 11:00.', time: new Date().toISOString() }
      ],
      messages: []
    };
  }

  function db() {
    let data = null;
    try { data = JSON.parse(safeGet(localStorage, DB_KEY)); } catch (e) { data = null; }
    if (!data || !data.students) { data = seed(); save(data); }
    return data;
  }
  function save(data) { safeSet(localStorage, DB_KEY, JSON.stringify(data)); }

  /* Status of one service row is derived from the latest upload for it. */
  function statusFor(data, studentId, key, feeId) {
    const ups = data.uploads.filter(function (u) {
      return u.studentId === studentId && u.key === key && (u.feeId || null) === (feeId || null);
    }).sort(function (a, b) { return b.id - a.id; });
    if (!ups.length) return { status: 'not_started', upload: null };
    return { status: ups[0].status === 'approved' ? 'completed' : ups[0].status, upload: ups[0] };
  }
  const BASE_SERVICES = [['medical', 0], ['enrollment', 1200], ['book', 350], ['residency', 600]];
  function serviceRows(data, student) {
    const rows = BASE_SERVICES.map(function (b) {
      const s = statusFor(data, student.id, b[0], null);
      return { key: b[0], feeId: null, label: t('svc.' + b[0]), amount: b[1], status: s.status, upload: s.upload };
    });
    data.fees.filter(function (f) { return f.studentId === student.id; }).forEach(function (f) {
      const s = statusFor(data, student.id, 'additional', f.id);
      rows.push({ key: 'additional', feeId: f.id, label: f.title, amount: f.amount, status: s.status, upload: s.upload, due: f.due });
    });
    return rows;
  }
  function progressOf(data, student) {
    const rows = serviceRows(data, student);
    const done = rows.filter(function (r) { return r.status === 'completed'; }).length;
    return { done: done, total: rows.length, pct: Math.round(done / rows.length * 100) };
  }
  function feeTotals(data, student) {
    let total = 0, paid = 0;
    serviceRows(data, student).forEach(function (r) {
      total += r.amount;
      if (r.status === 'completed') paid += r.amount;
    });
    return { total: total, paid: paid, unpaid: total - paid };
  }

  function sendEmail(data, to, subject, body, kind, quiet) {
    data.outbox.push({ id: nextId(data.outbox), to: to, subject: subject, body: body || '', time: new Date().toISOString(), kind: kind || 'info' });
    if (!quiet) toast(t('db.toast.email') + ' ' + to, 'ok');
  }

  /* ------------------------------------------------------
     Student notifications = emails sent to the student's address.
     Password-reset mails are excluded (they are security mails, not updates).
     Read state: data.reads[studentId] = id of the last email seen.
     ------------------------------------------------------ */
  function notificationsOf(user) {
    if (!user || user.role === 'staff') return [];
    const mail = String(user.email || '').toLowerCase();
    return db().outbox.filter(function (o) { return o.kind !== 'reset' && String(o.to).toLowerCase() === mail; })
      .sort(function (a, b) { return b.id - a.id; });
  }
  function unreadCount(user) {
    const seen = ((db().reads || {})[user && user.id]) || 0;
    return notificationsOf(user).filter(function (n) { return n.id > seen; }).length;
  }
  function lastSeen(user) { return ((db().reads || {})[user.id]) || 0; }
  function markAllRead(user) {
    const data = db(), list = notificationsOf(user);
    data.reads = data.reads || {};
    data.reads[user.id] = list.length ? list[0].id : 0;
    save(data);
  }

  function createStudent(data, f) {
    const n = data.students.reduce(function (m, s) { return Math.max(m, parseInt(s.studentNo.slice(5), 10) || 0); }, 0) + 1;
    const no = 'S2026' + String(n).padStart(3, '0');
    const s = {
      id: nextId(data.students), studentNo: no, username: no, password: null,
      fullName: f.fullName, email: f.email, phone: f.phone || '', nationality: f.nationality || '',
      passport: f.passport || '', dob: f.dob || '', faculty: f.faculty || '', program: f.program || ''
    };
    data.students.push(s);
    return { student: s, passcode: String(s.dob).replace(/\D/g, '') };
  }

  /* ------------------------------------------------------
     5. Authentication (session lives in sessionStorage)
     ------------------------------------------------------ */
  const SESSION_KEY = 'isus_session';
  const IDLE_MS = 15 * 60 * 1000;

  function session() { try { return JSON.parse(safeGet(sessionStorage, SESSION_KEY)); } catch (e) { return null; } }
  function currentUser() {
    const s = session();
    if (!s) return null;
    const data = db();
    const list = s.role === 'staff' ? data.staff : data.students;
    const u = list.find(function (x) { return x.id === s.id; });
    return u ? Object.assign({ role: s.role }, u) : null;
  }
  function digits(v) { return String(v == null ? '' : v).replace(/\D/g, ''); }
  function normId(v) { return String(v == null ? '' : v).replace(/\s+/g, '').toUpperCase(); }

  /* Failed-attempt lockout (per role). In production enforce this on the server. */
  function lockInfo(role) { try { return JSON.parse(safeGet(localStorage, 'isus_lock_' + role)) || { count: 0, until: 0 }; } catch (e) { return { count: 0, until: 0 }; } }
  function lockedFor(role) { const l = lockInfo(role); return l.until > Date.now() ? Math.ceil((l.until - Date.now()) / 60000) : 0; }
  function recordFail(role) {
    const l = lockInfo(role);
    l.count = (l.until && l.until <= Date.now() ? 0 : l.count || 0) + 1;
    if (l.count >= 5) { l.until = Date.now() + 5 * 60000; l.count = 0; }
    safeSet(localStorage, 'isus_lock_' + role, JSON.stringify(l));
  }
  function clearFails(role) { safeSet(localStorage, 'isus_lock_' + role, '{}'); }

  /* Students sign in with ID/passport + (date of birth YYYYMMDD on first login, or their own passcode).
     Staff sign in with username + password. The two roles search different tables. */
  function login(role, identifier, secret) {
    const data = db();
    let u;
    if (role === 'staff') {
      u = data.staff.find(function (x) { return x.username.toLowerCase() === String(identifier).trim().toLowerCase() && x.password === secret; });
    } else {
      const id = normId(identifier);
      u = data.students.find(function (x) {
        if (!id || normId(x.passport) !== id) return false;
        if (x.password) return x.password === secret;
        const d = digits(x.dob);
        return d.length === 8 && digits(secret) === d;
      });
    }
    if (!u) { recordFail(role); return null; }
    clearFails(role);
    safeSet(sessionStorage, SESSION_KEY, JSON.stringify({ role: role, id: u.id, last: Date.now() }));
    return Object.assign({ role: role }, u);
  }
  function logout(expired) {
    const s = session();
    try { sessionStorage.removeItem(SESSION_KEY); } catch (e) { /* ignore */ }
    location.href = (s && s.role === 'staff' ? 'staff-login.html' : 'login.html') + (expired ? '?expired=1' : '');
  }
  /* Role guard: send visitors to login, and keep each role on its own pages. */
  function requireAuth(role) {
    const u = currentUser();
    if (!u) { location.replace(role === 'staff' ? 'staff-login.html' : 'login.html'); return null; }
    if (role && u.role !== role) { location.replace(u.role === 'staff' ? 'dashboard.html' : 'profile.html'); return null; }
    startIdleTimer();
    return u;
  }
  let idleStarted = false;
  function startIdleTimer() {
    if (idleStarted) return;
    idleStarted = true;
    function touch() {
      const s = session();
      if (s) { s.last = Date.now(); safeSet(sessionStorage, SESSION_KEY, JSON.stringify(s)); }
    }
    ['click', 'keydown', 'mousemove', 'touchstart'].forEach(function (ev) {
      let throttle = 0;
      document.addEventListener(ev, function () { const n = Date.now(); if (n - throttle > 15000) { throttle = n; touch(); } }, { passive: true });
    });
    setInterval(function () {
      const s = session();
      if (s && Date.now() - s.last > IDLE_MS) logout(true);
    }, 30000);
  }
  /* ------------------------------------------------------
     Password reset (demo). In production: the server creates a random,
     single-use, expiring token, stores only its hash, and emails the link.
     ------------------------------------------------------ */
  const RESET_MS = 30 * 60 * 1000;
  function randomToken() {
    const a = new Uint8Array(24);
    (window.crypto || window.msCrypto).getRandomValues(a);
    return Array.prototype.map.call(a, function (b) { return ('0' + b.toString(16)).slice(-2); }).join('');
  }
  /* Always behaves the same from the outside so nobody can probe which accounts exist. */
  function requestReset(role, identifier, email) {
    const data = db();
    const mail = String(email || '').trim().toLowerCase();
    let u = null;
    if (role === 'staff') {
      u = data.staff.find(function (x) { return x.username.toLowerCase() === String(identifier).trim().toLowerCase() && x.email.toLowerCase() === mail; });
    } else {
      const id = normId(identifier);
      u = data.students.find(function (x) { return id && normId(x.passport) === id && x.email.toLowerCase() === mail; });
    }
    if (!u) return null;
    data.resets = (data.resets || []).filter(function (r) { return r.expires > Date.now() && !(r.role === role && r.userId === u.id); });
    const token = randomToken();
    data.resets.push({ token: token, role: role, userId: u.id, expires: Date.now() + RESET_MS });
    sendEmail(data, u.email, t('fg.mail.subject'), t('fg.mail.body'), 'reset', true);
    save(data);
    return token;
  }
  function findReset(token) {
    const data = db();
    return (data.resets || []).find(function (r) { return r.token === token && r.expires > Date.now(); }) || null;
  }
  function completeReset(token, next, confirm) {
    const r = findReset(token);
    if (!r) return 'rs.invalid';
    if (String(next).length < 8) return 'pf.pwd.short';
    if (next !== confirm) return 'pf.pwd.match';
    const data = db();
    const list = r.role === 'staff' ? data.staff : data.students;
    const u = list.find(function (x) { return x.id === r.userId; });
    if (!u) return 'rs.invalid';
    u.password = next;
    data.resets = data.resets.filter(function (x) { return x.token !== token; });
    save(data);
    clearFails(r.role);
    return null;
  }
  function resetRole(token) { const r = findReset(token); return r ? r.role : null; }

  function changePassword(user, current, next, confirm) {
    const okCurrent = user.password ? current === user.password
      : (user.role !== 'staff' && digits(user.dob).length === 8 && digits(current) === digits(user.dob));
    if (!okCurrent) return 'pf.pwd.cur';
    if (next.length < 8) return 'pf.pwd.short';
    if (next !== confirm) return 'pf.pwd.match';
    const data = db();
    const list = user.role === 'staff' ? data.staff : data.students;
    list.find(function (x) { return x.id === user.id; }).password = next;
    save(data);
    return null;
  }

  /* ------------------------------------------------------
     6. UI: header, toast, modal
     ------------------------------------------------------ */


  /* Uploaded file storage (browser IndexedDB, demo only). In production, files go to your server. */
  const Files = (function () {
    let dbp = null;
    function open() {
      if (dbp) return dbp;
      dbp = new Promise(function (res, rej) {
        if (!window.indexedDB) { rej(new Error('no idb')); return; }
        const r = indexedDB.open('isus_files', 1);
        r.onupgradeneeded = function () { r.result.createObjectStore('files'); };
        r.onsuccess = function () { res(r.result); };
        r.onerror = function () { rej(r.error); };
      });
      return dbp;
    }
    function run(mode, fn) {
      return open().then(function (db) {
        return new Promise(function (res, rej) {
          const tx = db.transaction('files', mode), req = fn(tx.objectStore('files'));
          tx.oncomplete = function () { res(req.result); };
          tx.onerror = function () { rej(tx.error); };
        });
      });
    }
    return {
      put: function (id, file) { return run('readwrite', function (st) { return st.put({ blob: file, name: file.name, type: file.type }, id); }); },
      get: function (id) { return run('readonly', function (st) { return st.get(id); }).then(function (v) { return v || null; }); }
    };
  })();

  /* Open a stored upload in a preview modal (used by staff and by the student's own file) */
  function previewUpload(upload, title, extraHtml) {
    const m = modal(title || upload.fileName,
      '<div class="file-preview" id="file-preview"><p class="muted">…</p></div>' + (extraHtml || ''));
    m.el.classList.add('modal--wide');
    const box = m.el.querySelector('#file-preview');
    Files.get(upload.id).then(function (rec) {
      if (!rec) { box.innerHTML = '<div class="alert alert--info">' + esc(t('db.nofile')) + '</div>'; return; }
      const url = URL.createObjectURL(rec.blob);
      let inner;
      if (rec.type === 'application/pdf') inner = '<iframe src="' + url + '" title="' + esc(rec.name) + '"></iframe>';
      else if ((rec.type || '').indexOf('image/') === 0) inner = '<img src="' + url + '" alt="' + esc(rec.name) + '">';
      else inner = '';
      box.innerHTML = inner + '<p style="margin:.75rem 0 0"><a class="btn btn--ghost btn--sm" href="' + url + '" download="' + esc(rec.name) + '">' + esc(t('db.download')) + '</a> <small class="muted" dir="ltr">' + esc(rec.name) + '</small></p>';
    }).catch(function () { box.innerHTML = '<div class="alert alert--bad">' + esc(t('db.fileerr')) + '</div>'; });
    return m;
  }

  /* Inline SVG icons (stroke = currentColor) */
  const ICON_PATHS = {
    medical: '<path d="M6 3v6a4 4 0 0 0 8 0V3"/><path d="M4 3h4M12 3h4"/><path d="M10 13v2a5 5 0 0 0 10 0v-2"/><circle cx="20" cy="11" r="2"/>',
    enrollment: '<path d="M22 10 12 5 2 10l10 5 10-5z"/><path d="M6 12v5c3 2 9 2 12 0v-5"/>',
    book: '<path d="M4 5a2 2 0 0 1 2-2h13v16H6a2 2 0 0 0-2 2V5z"/><path d="M4 19a2 2 0 0 1 2-2h13"/>',
    residency: '<path d="M3 11 12 4l9 7"/><path d="M5 10v10h14V10"/><path d="M10 20v-6h4v6"/>',
    additional: '<rect x="2" y="5" width="20" height="14" rx="2"/><path d="M2 10h20M6 15h4"/>',
    mail: '<rect x="3" y="5" width="18" height="14" rx="2"/><path d="m3 7 9 6 9-6"/>',
    pin: '<path d="M12 21s7-6.2 7-11a7 7 0 0 0-14 0c0 4.8 7 11 7 11z"/><circle cx="12" cy="10" r="2.5"/>',
    clock: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
    phone: '<path d="M5 4h4l2 5-2.5 1.5a11 11 0 0 0 5 5L15 13l5 2v4a2 2 0 0 1-2 2A16 16 0 0 1 3 6a2 2 0 0 1 2-2z"/>',
    chart: '<path d="M4 20V4M4 20h16"/><path d="M8 16v-5M12 16V8M16 16v-8"/>',
    users: '<circle cx="9" cy="8" r="3.5"/><path d="M2.5 20c.6-3.5 3.2-5.5 6.5-5.5s5.9 2 6.5 5.5"/><path d="M16 4.7a3.5 3.5 0 0 1 0 6.6M18 14.8c1.9.7 3.2 2.4 3.5 5.2"/>',
    filecheck: '<path d="M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8z"/><path d="M14 3v5h5"/><path d="m9 15 2 2 4-4"/>',
    bell: '<path d="M18 8a6 6 0 0 0-12 0c0 7-3 9-3 9h18s-3-2-3-9"/><path d="M13.7 21a2 2 0 0 1-3.4 0"/>',
    calendar: '<rect x="3" y="5" width="18" height="16" rx="2"/><path d="M3 10h18M8 3v4M16 3v4"/>',
    wallet: '<path d="M3 7a2 2 0 0 1 2-2h13v4"/><path d="M3 7v11a2 2 0 0 0 2 2h15V9H5a2 2 0 0 1-2-2z"/><circle cx="16.5" cy="14.5" r="1"/>',
    sun: '<circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/>',
    moon: '<path d="M21 13A9 9 0 1 1 11 3a7 7 0 0 0 10 10z"/>',
    menu: '<path d="M4 6h16M4 12h16M4 18h16"/>',
    printer: '<path d="M7 9V3h10v6"/><rect x="4" y="9" width="16" height="8" rx="2"/><path d="M7 14h10v7H7z"/>',
    upload: '<path d="M12 16V4M7 9l5-5 5 5"/><path d="M4 16v3a1 1 0 0 0 1 1h14a1 1 0 0 0 1-1v-3"/>',
    arrow: '<path d="M5 12h14M13 6l6 6-6 6"/>',
    back: '<path d="M19 12H5M11 6l-6 6 6 6"/>',
    signout: '<path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4"/><path d="M16 17l5-5-5-5M21 12H9"/>',
    file: '<path d="M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8z"/><path d="M14 3v5h5"/>'
  };
  function icon(name, size) {
    return '<svg class="ico-svg" width="' + (size || 22) + '" height="' + (size || 22) + '" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false">' + (ICON_PATHS[name] || ICON_PATHS.file) + '</svg>';
  }
  function fillIcons(root) {
    (root || document).querySelectorAll('[data-icon]').forEach(function (n) { if (!n.firstChild) n.innerHTML = icon(n.dataset.icon, Number(n.dataset.size) || 22); });
  }

  function logosHtml() {
    return '<span class="logos" aria-hidden="false">' +
      '<img class="logo-img" src="img/university-logo.png" alt="' + esc(t('logo.uni')) + '" height="40">' +
      '<img class="logo-img" src="img/faculty-logo.png" alt="' + esc(t('logo.fci')) + '" height="40">' +
      '</span>';
  }
  function themeBtnHtml() {
    const dark = getTheme() === 'dark';
    return '<button class="theme-btn" id="theme-btn" type="button" aria-pressed="' + dark + '" aria-label="' + esc(t(dark ? 'theme.light' : 'theme.dark')) + '" title="' + esc(t(dark ? 'theme.light' : 'theme.dark')) + '">' + icon(dark ? 'sun' : 'moon', 20) + '</button>';
  }
  function bindThemeBtn(root) {
    const b = root.querySelector('#theme-btn');
    if (!b) return;
    b.addEventListener('click', function () {
      const next = getTheme() === 'dark' ? 'light' : 'dark';
      try { localStorage.setItem(THEME_KEY, next); } catch (e) {}
      applyTheme(next);
      const dark = next === 'dark', lbl = t(dark ? 'theme.light' : 'theme.dark');
      b.innerHTML = icon(dark ? 'sun' : 'moon', 20); b.setAttribute('aria-pressed', dark); b.setAttribute('aria-label', lbl); b.title = lbl;
    });
  }
  /* Pages without the site header (sign-in pages) get logos + a theme button */
  function decorateGate() {
    const top = document.querySelector('.gate__top');
    if (!top || top.querySelector('#theme-btn')) return;
    const holder = document.createElement('div');
    holder.className = 'gate__tools';
    const lb = top.querySelector('#lang-btn');
    if (lb) { top.insertBefore(holder, lb); holder.appendChild(lb); }
    else top.appendChild(holder);
    holder.insertAdjacentHTML('afterbegin', themeBtnHtml());
    bindThemeBtn(holder);
    const wrap = document.querySelector('.gate__wrap');
    if (wrap && !wrap.querySelector('.logos')) wrap.insertAdjacentHTML('afterbegin', '<div class="gate__logos">' + logosHtml() + '</div>');
  }

  function renderHeader() {
    const el = document.getElementById('site-header');
    if (!el) { decorateGate(); return; }
    const u = currentUser();
    const page = (location.pathname.split('/').pop() || 'index.html');
    const cur = function (p) { return page === p ? ' aria-current="page"' : ''; };
    const staff = !!(u && u.role === 'staff');
    let links;
    if (staff) {
      links = '<a href="dashboard.html"' + cur('dashboard.html') + '>' + t('nav.dashboard') + '</a>' +
        '<a href="profile.html"' + cur('profile.html') + '>' + t('nav.profile') + '</a>';
    } else {
      links = '<a href="index.html"' + cur('index.html') + '>' + t('nav.home') + '</a>' +
        '<a href="index.html#services">' + t('nav.services') + '</a>' +
        '<a href="index.html#how">' + t('nav.how') + '</a>' +
        '<a href="index.html#contact">' + t('nav.contact') + '</a>';
      if (u) {
        const n = unreadCount(u);
        links += '<a href="profile.html"' + cur('profile.html') + '>' + t('nav.profile') + '</a>' +
          '<a href="notifications.html"' + cur('notifications.html') + '>' + t('nav.notifs') + (n ? ' <span class="nav__dot" aria-label="' + n + ' ' + esc(t('nt.unread')) + '">' + n + '</span>' : '') + '</a>';
      }
    }
    const action = u
      ? '<button class="btn btn--sm btn--signout" id="logout-btn" type="button">' + icon('signout', 16) + '<span>' + t('nav.logout') + '</span></button>'
      : '<a class="btn btn--primary btn--sm" href="login.html">' + t('nav.signin') + '</a>';
    const home = staff ? 'dashboard.html' : 'index.html';
    el.className = 'site-header';
    el.innerHTML =
      '<div class="container site-header__inner">' +
      '<a class="brand" href="' + home + '">' + logosHtml() + '<span class="brand__text">' + t('brand') + '</span></a>' +
      '<button class="menu-btn" id="menu-btn" type="button" aria-label="Menu" aria-expanded="false">' + icon('menu', 22) + '</button>' +
      '<nav class="nav" id="main-nav" aria-label="Main">' + links + '</nav>' +
      '<div class="header-actions">' +
      themeBtnHtml() + '<button class="lang-btn" id="lang-btn" type="button" aria-label="Language">' + (lang === 'ar' ? 'English' : 'العربية') + '</button>' + action +
      '</div></div>';
    el.querySelector('#lang-btn').addEventListener('click', function () { setLang(lang === 'ar' ? 'en' : 'ar'); });
    bindThemeBtn(el);
    const lo = el.querySelector('#logout-btn');
    if (lo) lo.addEventListener('click', function () { logout(false); });
    const mb = el.querySelector('#menu-btn'), nav = el.querySelector('#main-nav');
    mb.addEventListener('click', function () { const o = nav.classList.toggle('is-open'); mb.setAttribute('aria-expanded', o); });
    nav.addEventListener('click', function (e) { if (e.target.closest('a')) nav.classList.remove('is-open'); });
  }

  function toast(msg, type) {
    let box = document.querySelector('.toasts');
    if (!box) { box = document.createElement('div'); box.className = 'toasts'; box.setAttribute('role', 'status'); box.setAttribute('aria-live', 'polite'); document.body.appendChild(box); }
    const el = document.createElement('div');
    el.className = 'toast' + (type ? ' toast--' + type : '');
    el.textContent = msg;
    box.appendChild(el);
    setTimeout(function () { el.remove(); }, 4200);
  }

  function modal(title, html) {
    const back = document.createElement('div');
    back.className = 'modal-backdrop';
    back.innerHTML = '<div class="modal" role="dialog" aria-modal="true" aria-label="' + esc(title) + '">' +
      '<div class="modal__head"><h2>' + esc(title) + '</h2><button class="icon-btn" type="button" data-close aria-label="' + esc(t('close')) + '">×</button></div>' +
      '<div class="modal__body">' + html + '</div></div>';
    document.body.appendChild(back);
    function onKey(e) { if (e.key === 'Escape') close(); }
    function close() { back.remove(); document.removeEventListener('keydown', onKey); }
    back.addEventListener('click', function (e) { if (e.target === back || e.target.closest('[data-close]')) close(); });
    document.addEventListener('keydown', onKey);
    const first = back.querySelector('input:not([type=hidden]),select,textarea');
    if (first) first.focus();
    return { el: back.querySelector('.modal'), close: close };
  }

  /* Footer year + initial render on every page */
  document.addEventListener('DOMContentLoaded', function () {
    applyI18n();
    renderHeader();
    fillIcons();
    document.querySelectorAll('[data-logos]').forEach(function (n) { n.innerHTML = logosHtml(); });
    const y = document.getElementById('year');
    if (y) y.textContent = new Date().getFullYear();
  });

  (function () {
    const page = location.pathname.split('/').pop() || 'index.html';
    const u = currentUser();
    if (u && u.role === 'staff' && ['index.html', 'login.html', 'service.html', 'notifications.html'].indexOf(page) >= 0) location.replace('dashboard.html');
  })();

  global.App = {
    t: t, applyI18n: applyI18n, setLang: setLang, lang: function () { return lang; },
    esc: esc, money: money, fmtDate: fmtDate, fmtDateTime: fmtDateTime, initials: initials, badge: badge, nextId: nextId,
    db: db, save: save, serviceRows: serviceRows, progressOf: progressOf, feeTotals: feeTotals,
    sendEmail: sendEmail, notificationsOf: notificationsOf, unreadCount: unreadCount, lastSeen: lastSeen, markAllRead: markAllRead,
    requestReset: requestReset, completeReset: completeReset, resetRole: resetRole, createStudent: createStudent, addDays: addDays,
    currentUser: currentUser, login: login, lockedFor: lockedFor, logout: logout, requireAuth: requireAuth, changePassword: changePassword,
    files: Files, previewUpload: previewUpload, renderHeader: renderHeader, logosHtml: logosHtml, icon: icon, fillIcons: fillIcons, toast: toast, modal: modal
  };
})(window);
