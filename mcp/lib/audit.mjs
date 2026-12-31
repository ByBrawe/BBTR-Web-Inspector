// Passive security audit for BBTR Web Inspector archives.
// Read-only heuristics over captured client-side evidence. Never emits raw secrets/cookie values.
// Scope reminder: use only on your own sites or sites you are explicitly authorized to test.

import { normalizeLang, isSupportedLang, LANGUAGE_CODES, LANGUAGES } from "./i18n.mjs";

export const SEVERITIES = ["critical", "high", "medium", "low", "info"];
const SEV_RANK = Object.fromEntries(SEVERITIES.map((s, i) => [s, i]));
const MAX_EVIDENCE = 15;

const RULES = {
  "secret-in-html": {
    severity: "high", category: "secrets",
    en: { title: "Secret-like value exposed in HTML", description: "A high-confidence credential/token pattern was found in a captured HTML snapshot (inline scripts, meta tags or markup).", recommendation: "Remove the secret from client-delivered HTML, rotate it, and move privileged calls to a server-side proxy with short-lived scoped tokens." },
    tr: { title: "HTML içinde gizli anahtar benzeri değer", description: "Yakalanan HTML snapshot'ında (inline script, meta veya biçimlendirme) yüksek güvenli kimlik bilgisi/token deseni bulundu.", recommendation: "Gizli değeri istemciye giden HTML'den kaldırın, anahtarı döndürün ve ayrıcalıklı çağrıları kısa ömürlü kapsamlı token'larla sunucu tarafı proxy'ye taşıyın." }
  },
  "secret-in-request-header": {
    severity: "high", category: "secrets",
    en: { title: "Credential sent in a browser request header", description: "A captured fetch/XHR request carries an authentication or API-key header. Anything the browser sends is visible to the user and to injected client-side code.", recommendation: "Prefer HttpOnly cookies with CSRF protection, or route third-party API calls through your backend so long-lived API keys never reach the browser." },
    tr: { title: "Tarayıcı istek başlığında kimlik bilgisi", description: "Yakalanan fetch/XHR isteği kimlik doğrulama veya API anahtarı başlığı taşıyor. Tarayıcının gönderdiği her şey kullanıcıya ve enjekte edilen istemci koduna görünür.", recommendation: "CSRF korumalı HttpOnly çerezleri tercih edin veya üçüncü taraf API çağrılarını backend'iniz üzerinden geçirerek uzun ömürlü anahtarların tarayıcıya hiç ulaşmamasını sağlayın." }
  },
  "secret-in-request-body": {
    severity: "high", category: "secrets",
    en: { title: "Secret-like value in request body", description: "A captured request body contains a token/password-like value or high-confidence secret pattern.", recommendation: "Avoid placing reusable secrets in client-side request bodies; use server sessions and short-lived tokens, and do not log request bodies containing credentials." },
    tr: { title: "İstek gövdesinde gizli anahtar benzeri değer", description: "Yakalanan istek gövdesi token/şifre benzeri bir değer veya yüksek güvenli gizli desen içeriyor.", recommendation: "Yeniden kullanılabilir gizli değerleri istemci istek gövdelerine koymayın; sunucu oturumları ve kısa ömürlü token'lar kullanın, kimlik bilgisi içeren gövdesel istekleri loglamayın." }
  },
  "secret-in-response-body": {
    severity: "high", category: "secrets",
    en: { title: "Secret-like value in response body", description: "A captured response body contains a high-confidence credential/token pattern readable by client-side JavaScript.", recommendation: "Never return server-side secrets to the browser. Rotate the exposed credential and issue narrow, short-lived browser tokens instead." },
    tr: { title: "Yanıt gövdesinde gizli anahtar benzeri değer", description: "Yakalanan yanıt gövdesi istemci JavaScript'inin okuyabileceği yüksek güvenli kimlik bilgisi/token deseni içeriyor.", recommendation: "Sunucu tarafı gizli değerleri tarayıcıya asla döndürmeyin. Açığa çıkan kimlik bilgisini döndürün ve bunun yerine dar kapsamlı, kısa ömürlü tarayıcı token'ları verin." }
  },
  "secret-in-url": {
    severity: "high", category: "secrets",
    en: { title: "Secret-like parameter in URL", description: "A URL contains a query parameter whose name indicates a token, key, password or session identifier. URLs leak through history, referrer headers, logs and screenshots.", recommendation: "Move secrets out of URLs into headers or HttpOnly cookies; if a third-party API requires a URL key, restrict it by referrer/IP and rotate it." },
    tr: { title: "URL içinde gizli anahtar benzeri parametre", description: "Bir URL token, anahtar, şifre veya oturum kimliğine işaret eden sorgu parametresi içeriyor. URL'ler geçmiş, referrer başlıkları, loglar ve ekran görüntüleri yoluyla sızar.", recommendation: "Gizli değerleri URL'lerden çıkarıp başlıklara veya HttpOnly çerezlere taşıyın; üçüncü taraf API URL anahtarı zorunlu kılıyorsa referrer/IP kısıtı uygulayın ve düzenli döndürün." }
  },
  "secret-in-storage-value": {
    severity: "high", category: "secrets",
    en: { title: "Secret-like value in browser storage", description: "A high-confidence token/key pattern was found in localStorage, sessionStorage or IndexedDB values. Any XSS on the origin can read it.", recommendation: "Keep long-lived credentials out of JavaScript-readable storage; use HttpOnly/Secure cookies or memory-only short-lived tokens, and rotate what is already stored." },
    tr: { title: "Tarayıcı deposunda gizli anahtar benzeri değer", description: "localStorage, sessionStorage veya IndexedDB değerlerinde yüksek güvenli token/anahtar deseni bulundu. Kaynaktaki herhangi bir XSS bunu okuyabilir.", recommendation: "Uzun ömürlü kimlik bilgilerini JavaScript'in okuyabildiği depolarda tutmayın; HttpOnly/Secure çerezler veya yalnızca bellekte duran kısa ömürlü token'lar kullanın ve depoda duranları döndürün." }
  },
  "secret-in-storage-key": {
    severity: "medium", category: "secrets",
    en: { title: "Sensitive-looking browser storage key", description: "A storage key name suggests it holds authentication or secret material (value not shown).", recommendation: "Confirm what is stored under this key, move real credentials to HttpOnly cookies, and remove stale token-like entries." },
    tr: { title: "Hassas görünen tarayıcı deposu anahtarı", description: "Bir depo anahtarının adı kimlik doğrulama veya gizli materyal tuttuğuna işaret ediyor (değer gösterilmez).", recommendation: "Bu anahtar altında ne tutulduğunu doğrulayın, gerçek kimlik bilgilerini HttpOnly çerezlere taşıyın ve bayat token benzeri kayıtları temizleyin." }
  },
  "secret-in-framework-state": {
    severity: "high", category: "secrets",
    en: { title: "Secret-like value in framework state", description: "Captured React/Vue/Angular/Next.js state (props, hooks, store or __NEXT_DATA__) contains a credential pattern or sensitive assignment.", recommendation: "Do not serialize secrets into server-rendered state or client props; filter configuration on the server and pass only non-sensitive identifiers to components." },
    tr: { title: "Framework state içinde gizli anahtar benzeri değer", description: "Yakalanan React/Vue/Angular/Next.js state'i (props, hook'lar, store veya __NEXT_DATA__) kimlik bilgisi deseni ya da hassas atama içeriyor.", recommendation: "Gizli değerleri sunucu tarafı render edilen state veya istemci props'larına serileştirmeyin; yapılandırmayı sunucuda süzün ve bileşenlere yalnızca hassas olmayan kimlikleri aktarın." }
  },
  "jwt-long-lived": {
    severity: "medium", category: "secrets",
    en: { title: "Long-lived JWT observed", description: "A captured JWT has no exp claim, declares an excessive lifetime (more than seven days) or uses alg=none. Missing or long expiries widen the replay window, and unsigned tokens can be forged if accepted.", recommendation: "Use short-lived signed access tokens (minutes), rotate them with refresh tokens, reject alg=none, and always validate exp, issuer and audience server-side." },
    tr: { title: "Uzun ömürlü JWT gözlendi", description: "Yakalanan bir JWT'de exp talebi yok, aşırı uzun ömür (yedi günden fazla) bildiriliyor ya da alg=none kullanılıyor. Eksik veya uzun süreler tekrar oynatma penceresini genişletir; imzasız token'lar kabul edilirse taklit edilebilir.", recommendation: "Kısa ömürlü imzalı erişim token'ları (dakikalar) kullanın, bunları refresh token'larla döndürün, alg=none değerini reddedin ve exp, issuer ile audience değerlerini sunucu tarafında her zaman doğrulayın." }
  },
  "client-side-llm-api-key": {
    severity: "high", category: "ai",
    en: { title: "LLM provider API key used from the browser", description: "The page called an AI/LLM provider endpoint directly with a browser-visible credential (Authorization/x-api-key header or key query parameter).", recommendation: "Proxy LLM calls through your backend, keep the provider key server-side, add per-user rate limits and abuse controls, and rotate the exposed key." },
    tr: { title: "LLM sağlayıcı API anahtarı tarayıcıdan kullanılıyor", description: "Sayfa bir yapay zeka/LLM sağlayıcı uç noktasını tarayıcıya görünür bir kimlik bilgisiyle (Authorization/x-api-key başlığı veya key sorgu parametresi) doğrudan çağırdı.", recommendation: "LLM çağrılarını backend'iniz üzerinden proxy'leyin, sağlayıcı anahtarını sunucuda tutun, kullanıcı başına hız sınırı ve kötüye kullanım kontrolleri ekleyin ve açığa çıkan anahtarı döndürün." }
  },
  "client-side-llm-api": {
    severity: "info", category: "ai",
    en: { title: "Browser-side LLM API traffic observed", description: "The page talks to an AI/LLM provider directly from the browser. Prompts and model outputs are observable by the user and client-side scripts.", recommendation: "Treat prompts as public client data, never embed system secrets in prompts, and use a backend proxy when you need provider keys, moderation, quotas or logging." },
    tr: { title: "Tarayıcıdan LLM API trafiği gözlendi", description: "Sayfa bir yapay zeka/LLM sağlayıcısıyla doğrudan tarayıcıdan konuşuyor. Prompt'lar ve model çıktıları kullanıcı ve istemci script'leri tarafından gözlenebilir.", recommendation: "Prompt'ları herkese açık istemci verisi olarak kabul edin, prompt'lara sistem sırları gömmeyin; sağlayıcı anahtarı, moderasyon, kota veya log gerekiyorsa backend proxy kullanın." }
  },
  "sensitive-response-cacheable": {
    severity: "medium", category: "headers",
    en: { title: "Sensitive response is cacheable", description: "A response carrying credentials or tokens (or answering an authenticated request) lacks Cache-Control: no-store, or explicitly allows public or long-lived caching. Shared caches or browser history can retain sensitive data.", recommendation: "Send Cache-Control: no-store (and Pragma: no-cache for legacy clients) on authenticated, token-bearing and personal-data responses; avoid public or long max-age caching for them." },
    tr: { title: "Hassas yanıt önbelleğe alınabilir", description: "Kimlik bilgisi veya token taşıyan (ya da kimlik doğrulamalı bir isteğe yanıt veren) bir yanıtta Cache-Control: no-store yok ya da açıkça public veya uzun ömürlü önbellekleme izin veriliyor. Paylaşılan önbellekler veya tarayıcı geçmişi hassas verileri tutabilir.", recommendation: "Kimlik doğrulamalı, token taşıyan ve kişisel veri içeren yanıtlarda Cache-Control: no-store (eski istemciler için Pragma: no-cache) gönderin; bu yanıtlar için public veya uzun max-age önbelleklemeden kaçının." }
  },
  "cors-wildcard-credentials": {
    severity: "high", category: "headers",
    en: { title: "CORS allows any origin with credentials", description: "A response combined Access-Control-Allow-Origin: * with Access-Control-Allow-Credentials: true. Browsers normally reject this combination, but it signals a broken CORS design and may work through misconfigured proxies.", recommendation: "Reflect only explicitly allow-listed origins and never use '*' together with credentials; validate Origin server-side." },
    tr: { title: "CORS kimlik bilgileriyle her kaynağa açık", description: "Bir yanıt Access-Control-Allow-Origin: * ile Access-Control-Allow-Credentials: true değerlerini birleştiriyor. Tarayıcılar bu birleşimi normalde reddeder; ancak hatalı CORS tasarımına işaret eder ve yanlış yapılandırılmış proxy'lerde çalışabilir.", recommendation: "Yalnızca açıkça izin verilen kaynakları yansıtın, '*' ile credentials değerini asla birlikte kullanmayın; Origin'i sunucu tarafında doğrulayın." }
  },
  "cors-null-origin-credentials": {
    severity: "high", category: "headers",
    en: { title: "CORS trusts the null origin with credentials", description: "A response set Access-Control-Allow-Origin: null together with Access-Control-Allow-Credentials: true. Sandboxed iframes, data: URLs and file: contexts can present the null origin and may read credentialed responses if the browser honors it.", recommendation: "Never allow the null origin with credentials; reflect only explicit allow-listed origins and validate Origin server-side before enabling credentials." },
    tr: { title: "CORS kimlik bilgileriyle null kaynağına güveniyor", description: "Bir yanıt Access-Control-Allow-Origin: null ile Access-Control-Allow-Credentials: true değerlerini birlikte gönderdi. Sandbox'lı iframe'ler, data: URL'leri ve file: bağlamları null kaynağı olarak görünebilir ve tarayıcı kabul ederse kimlik bilgisi içeren yanıtları okuyabilir.", recommendation: "null kaynağına kimlik bilgileriyle asla izin vermeyin; yalnızca açıkça izin listesindeki kaynakları yansıtın ve credentials etkinleştirmeden önce Origin'i sunucu tarafında doğrulayın." }
  },
  "mixed-content": {
    severity: "high", category: "transport",
    en: { title: "Active mixed content in HTTPS page", description: "An HTTPS page loads an active resource (script, stylesheet, iframe, form, object or embed) over plain HTTP. Active mixed content can be blocked or tampered with on the network.", recommendation: "Serve every active resource over HTTPS on the same secure origin/CDN and add Content-Security-Policy: upgrade-insecure-requests." },
    tr: { title: "HTTPS sayfada aktif karma içerik", description: "HTTPS sayfa aktif bir kaynağı (script, stylesheet, iframe, form, object veya embed) düz HTTP üzerinden yüklüyor. Aktif karma içerik engellenebilir veya ağda değiştirilebilir.", recommendation: "Tüm aktif kaynakları aynı güvenli kaynak/CDN üzerinden HTTPS ile sunun ve Content-Security-Policy: upgrade-insecure-requests ekleyin." }
  },
  "mixed-content-request": {
    severity: "medium", category: "transport",
    en: { title: "HTTPS page requests insecure HTTP/WS endpoint", description: "A captured request from an HTTPS page targets http:// or ws://. Modern browsers block active mixed requests, and legacy paths expose data in cleartext.", recommendation: "Switch the endpoint to https:// or wss:// and redirect HTTP at the edge." },
    tr: { title: "HTTPS sayfa güvensiz HTTP/WS uç noktası çağırıyor", description: "HTTPS sayfadan yakalanan bir istek http:// veya ws:// hedefliyor. Modern tarayıcılar aktif karma istekleri engeller; eski yollar veriyi açık metin olarak taşır.", recommendation: "Uç noktayı https:// veya wss:// yapın ve HTTP'yi kenarda yönlendirin." }
  },
  "mixed-passive-content": {
    severity: "low", category: "transport",
    en: { title: "Passive mixed content in HTTPS page", description: "An HTTPS page embeds a passive resource (image, media) over plain HTTP. It can be blocked as mixed content or tampered with on the network.", recommendation: "Serve images and media over HTTPS." },
    tr: { title: "HTTPS sayfada pasif karma içerik", description: "HTTPS sayfa pasif bir kaynağı (görsel, medya) düz HTTP üzerinden gömüyor. Karma içerik olarak engellenebilir veya ağda değiştirilebilir.", recommendation: "Görsel ve medyaları HTTPS üzerinden sunun." }
  },
  "insecure-form-action": {
    severity: "high", category: "transport",
    en: { title: "Form submits over plain HTTP", description: "A form on the page posts to an http:// action, exposing all fields (including credentials) in cleartext.", recommendation: "Change the form action to HTTPS and enforce HSTS on the destination." },
    tr: { title: "Form düz HTTP'ye gönderiliyor", description: "Sayfadaki bir form http:// adresine gönderim yapıyor; tüm alanlar (kimlik bilgileri dahil) açık metin olarak taşınıyor.", recommendation: "Form action adresini HTTPS yapın ve hedefte HSTS zorunlu kılın." }
  },
  "password-form-get": {
    severity: "high", category: "transport",
    en: { title: "Password or token field submitted with GET", description: "A form or captured submission uses the GET method while containing password, token, OTP or payment-card fields. Browsers place GET form values in the URL, exposing them in history, logs, referrers and monitoring tools.", recommendation: "Use method=post (over HTTPS) for any form with credentials, tokens, OTP codes or payment data; never place such fields in query parameters." },
    tr: { title: "Şifre veya token alanı GET ile gönderiliyor", description: "Bir form veya yakalanan gönderim, şifre, token, OTP ya da ödeme kartı alanları içerirken GET yöntemini kullanıyor. Tarayıcılar GET form değerlerini URL'ye ekler; bu değerler geçmişte, loglarda, referrer'larda ve izleme araçlarında açığa çıkar.", recommendation: "Kimlik bilgisi, token, OTP kodu veya ödeme verisi içeren tüm formlarda (HTTPS üzerinden) method=post kullanın; bu tür alanları sorgu parametrelerine asla koymayın." }
  },
  "cross-origin-password-form": {
    severity: "high", category: "transport",
    en: { title: "Password form posts to a cross-origin destination", description: "A form containing a password field targets a different origin than the page. Users cannot verify where their credentials are sent, and a compromised or third-party destination receives them directly.", recommendation: "Post authentication forms to your own origin over HTTPS (or an explicitly trusted identity provider with a documented flow); avoid third-party or mixed origins for credential submission." },
    tr: { title: "Şifre formu farklı bir kaynağa gönderiyor", description: "Şifre alanı içeren bir form, sayfadan farklı bir kaynağı hedefliyor. Kullanıcılar kimlik bilgilerinin nereye gönderildiğini doğrulayamaz ve ele geçirilmiş ya da üçüncü taraf bir hedef bunları doğrudan alır.", recommendation: "Kimlik doğrulama formlarını HTTPS üzerinden kendi kaynağınıza (veya belgelenmiş akışa sahip, açıkça güvenilen bir kimlik sağlayıcıya) gönderin; kimlik bilgisi gönderimi için üçüncü taraf veya karma kaynaklardan kaçının." }
  },
  "password-form-over-http": {
    severity: "high", category: "transport",
    en: { title: "Password field on an unencrypted HTTP page", description: "A password input or password field was captured on an http:// origin. Credentials entered here travel without transport encryption.", recommendation: "Serve the login flow exclusively over HTTPS and redirect all HTTP traffic before rendering any form." },
    tr: { title: "Şifrelenmemiş HTTP sayfada şifre alanı", description: "http:// kaynağında şifre input'u veya şifre alanı yakalandı. Buraya girilen kimlik bilgileri taşıma şifrelemesi olmadan iletilir.", recommendation: "Giriş akışını yalnızca HTTPS üzerinden sunun ve herhangi bir form render edilmeden önce tüm HTTP trafiğini yönlendirin." }
  },
  "insecure-origin": {
    severity: "medium", category: "transport",
    en: { title: "Session captured on an HTTP origin", description: "The recorded origin uses http:// instead of https://. Test data and cookies from this origin are not protected in transit.", recommendation: "Use HTTPS everywhere; if this is a local test server, keep it bound to localhost and never enter real credentials." },
    tr: { title: "Oturum HTTP kaynağında yakalandı", description: "Kaydedilen kaynak https:// yerine http:// kullanıyor. Bu kaynağın test verileri ve çerezleri aktarımda korunmaz.", recommendation: "Her yerde HTTPS kullanın; bu bir yerel test sunucusuysa localhost'a bağlı tutun ve asla gerçek kimlik bilgisi girmeyin." }
  },
  "missing-sri": {
    severity: "medium", category: "supply-chain",
    en: { title: "Cross-origin script/stylesheet without Subresource Integrity", description: "A cross-origin script or stylesheet is loaded without an integrity attribute. If the third-party host or CDN is compromised, the browser executes modified code.", recommendation: "Pin cross-origin assets with SHA-384 integrity + crossorigin=\"anonymous\" and versioned URLs, or self-host them." },
    tr: { title: "Subresource Integrity olmadan çapraz kaynak script/stylesheet", description: "Çapraz kaynak bir script veya stylesheet integrity özniteliği olmadan yükleniyor. Üçüncü taraf sunucu veya CDN ele geçirilirse tarayıcı değiştirilmiş kodu çalıştırır.", recommendation: "Çapraz kaynak varlıkları SHA-384 integrity + crossorigin=\"anonymous\" ve sürümlü URL'lerle sabitleyin veya kendiniz barındırın." }
  },
  "unsafe-blank": {
    severity: "low", category: "browser",
    en: { title: "target=\"_blank\" link without noopener", description: "A new-tab link does not set rel=\"noopener\" or rel=\"noreferrer\". Modern browsers isolate opener by default, but older engines and embedded webviews may allow tabnabbing or referrer leakage.", recommendation: "Add rel=\"noopener noreferrer\" to every target=\"_blank\" link." },
    tr: { title: "noopener olmadan target=\"_blank\" bağlantısı", description: "Yeni sekmede açılan bağlantıda rel=\"noopener\" veya rel=\"noreferrer\" yok. Modern tarayıcılar opener'ı varsayılan olarak izole eder; ancak eski motorlar ve gömülü webview'lar tabnabbing veya referrer sızıntısına izin verebilir.", recommendation: "Her target=\"_blank\" bağlantısına rel=\"noopener noreferrer\" ekleyin." }
  },
  "weak-csp": {
    severity: "medium", category: "headers",
    en: { title: "Weak Content-Security-Policy in meta tag", description: "A CSP meta tag allows 'unsafe-inline', 'unsafe-eval' or broad wildcards/schemes, weakening XSS mitigation.", recommendation: "Prefer a server-set CSP header with nonces/hashes, avoid unsafe-inline/unsafe-eval and restrict script-src/default-src to trusted origins." },
    tr: { title: "Meta etiketinde zayıf Content-Security-Policy", description: "CSP meta etiketi 'unsafe-inline', 'unsafe-eval' veya geniş joker/şemalara izin veriyor; bu XSS korumasını zayıflatır.", recommendation: "Nonce/hash kullanan sunucu tarafı CSP başlığını tercih edin, unsafe-inline/unsafe-eval'den kaçının ve script-src/default-src'yi güvenilir kaynaklarla sınırlayın." }
  },
  "missing-csp": {
    severity: "low", category: "headers",
    en: { title: "No CSP meta tag in captured HTML", description: "No Content-Security-Policy meta tag was found in the HTML snapshot. The site may still send CSP as an HTTP header, which BBTR does not capture for main documents; verify server headers separately.", recommendation: "Send a strict Content-Security-Policy response header (and consider meta CSP as defense in depth)." },
    tr: { title: "Yakalanan HTML'de CSP meta etiketi yok", description: "HTML snapshot'ında Content-Security-Policy meta etiketi bulunamadı. Site CSP'yi HTTP başlığı olarak gönderiyor olabilir; BBTR ana doküman başlıklarını yakalamaz, sunucu başlıklarını ayrıca doğrulayın.", recommendation: "Sıkı bir Content-Security-Policy yanıt başlığı gönderin (savunma derinliği için meta CSP de düşünün)." }
  },
  "missing-security-headers": {
    severity: "low", category: "headers",
    en: { title: "HTML response missing common security headers", description: "Captured HTML responses (via fetch/XHR response headers) lack one or more baseline headers: X-Content-Type-Options, Referrer-Policy, X-Frame-Options/frame-ancestors, or Content-Security-Policy. Main document headers may not be captured by BBTR; verify with curl or DevTools.", recommendation: "Add X-Content-Type-Options: nosniff, Referrer-Policy: strict-origin-when-cross-origin, frame protection (CSP frame-ancestors or X-Frame-Options) and a strict CSP." },
    tr: { title: "HTML yanıtında yaygın güvenlik başlıkları eksik", description: "Yakalanan HTML yanıtlarında (fetch/XHR yanıt başlıkları) bir veya daha fazla temel başlık eksik: X-Content-Type-Options, Referrer-Policy, X-Frame-Options/frame-ancestors veya Content-Security-Policy. Ana doküman başlıkları BBTR tarafından yakalanmamış olabilir; curl veya DevTools ile doğrulayın.", recommendation: "X-Content-Type-Options: nosniff, Referrer-Policy: strict-origin-when-cross-origin, çerçeve koruması (CSP frame-ancestors veya X-Frame-Options) ve sıkı CSP ekleyin." }
  },
  "cookie-no-secure": {
    severity: "medium", category: "cookies",
    en: { title: "Cookie without Secure flag", description: "A captured cookie is missing the Secure attribute, so the browser may send it over plain HTTP.", recommendation: "Set Secure on all cookies (and __Host-/__Secure- prefixes where applicable)." },
    tr: { title: "Secure bayrağı olmayan çerez", description: "Yakalanan çerezde Secure özniteliği yok; tarayıcı onu düz HTTP üzerinden gönderebilir.", recommendation: "Tüm çerezlere Secure ekleyin (uygun yerlerde __Host-/__Secure- önekleriyle)." }
  },
  "cookie-no-httponly": {
    severity: "medium", category: "cookies",
    en: { title: "Cookie readable by JavaScript (no HttpOnly)", description: "A captured cookie lacks HttpOnly, so any XSS can steal it via document.cookie.", recommendation: "Mark session and authentication cookies HttpOnly; keep only non-sensitive UI preferences readable by scripts." },
    tr: { title: "JavaScript'in okuyabildiği çerez (HttpOnly yok)", description: "Yakalanan çerezde HttpOnly yok; herhangi bir XSS document.cookie ile onu çalabilir.", recommendation: "Oturum ve kimlik doğrulama çerezlerini HttpOnly yapın; script'lerin okuyabildiği kısımda yalnızca hassas olmayan arayüz tercihleri kalsın." }
  },
  "cookie-no-samesite": {
    severity: "low", category: "cookies",
    en: { title: "Cookie without explicit SameSite", description: "A captured cookie has no explicit SameSite attribute. Browser defaults vary, so CSRF exposure should be verified explicitly.", recommendation: "Set SameSite=Lax (or Strict) explicitly on cookies that do not need cross-site use." },
    tr: { title: "Açık SameSite değeri olmayan çerez", description: "Yakalanan çerezde açık SameSite özniteliği yok. Tarayıcı varsayılanları değişebilir; CSRF maruziyeti ayrıca doğrulanmalı.", recommendation: "Çapraz site kullanımı gerektirmeyen çerezlere açıkça SameSite=Lax (veya Strict) ekleyin." }
  },
  "cookie-samesite-none": {
    severity: "low", category: "cookies",
    en: { title: "Cookie with SameSite=None", description: "A captured cookie uses SameSite=None and is therefore sent in cross-site contexts; it must be Secure and minimal.", recommendation: "Confirm cross-site use is required, keep SameSite=None cookies Secure and narrowly scoped, and prefer partitioned cookies (Partitioned; Secure)." },
    tr: { title: "SameSite=None çerez", description: "Yakalanan çerez SameSite=None kullanıyor ve bu yüzden çapraz site bağlamlarında gönderiliyor; Secure olmalı ve kapsamı dar tutulmalı.", recommendation: "Çapraz site kullanımının gerekli olduğunu doğrulayın, SameSite=None çerezleri Secure ve dar kapsamlı tutun, mümkünse bölümlenmiş çerezleri (Partitioned; Secure) tercih edin." }
  },
  "cookie-overbroad-domain": {
    severity: "medium", category: "cookies",
    en: { title: "Cookie scoped too broadly or with invalid prefix", description: "A cookie is scoped to a parent domain shared with sibling/subdomains, or a __Host-/__Secure- prefixed cookie violates its strict rules (Secure, host-only and Path=/ for __Host-). A compromised subdomain can receive or overwrite the cookie.", recommendation: "Use host-only cookies without a Domain attribute where possible, set Secure (and Path=/ for __Host-) and keep sensitive cookies on the narrowest host; remove Domain when sharing is unnecessary." },
    tr: { title: "Çerez çok geniş kapsamlı veya öneki geçersiz", description: "Bir çerez kardeş/alt alan adlarıyla paylaşılan üst alan adına kapsamlandırılmış ya da __Host-/__Secure- önekli bir çerez katı kurallarını ihlal ediyor (__Host- için Secure, host-only ve Path=/). Ele geçirilmiş bir alt alan adı çerezi alabilir veya değiştirebilir.", recommendation: "Mümkün olduğunda Domain özniteliği olmadan host-only çerezler kullanın, Secure (ve __Host- için Path=/) ayarlayın ve hassas çerezleri en dar ana bilgisayarda tutun; paylaşım gerekmiyorsa Domain'i kaldırın." }
  },
  "source-map-exposed": {
    severity: "medium", category: "info-disclosure",
    en: { title: "Source map requested or captured", description: "A .map file request was observed. Public source maps can expose original source code, comments, internal endpoints and occasionally secrets.", recommendation: "Do not publish production source maps publicly (use hidden-source-map + private upload to error tracking), or restrict .map files by auth/IP." },
    tr: { title: "Source map istendi veya yakalandı", description: ".map dosyası isteği gözlendi. Herkese açık source map'ler özgün kaynak kodu, yorumları, iç uç noktaları ve bazen gizli değerleri açığa çıkarabilir.", recommendation: "Üretim source map'lerini herkese açık yayınlamayın (hidden-source-map + hata izlemeye özel yükleme kullanın) veya .map dosyalarını kimlik doğrulama/IP ile kısıtlayın." }
  },
  "source-map-reference": {
    severity: "low", category: "info-disclosure",
    en: { title: "sourceMappingURL reference in JavaScript", description: "A captured JavaScript body references a source map. Even if not fetched during the recording, the map may be publicly reachable.", recommendation: "Check whether the referenced map is publicly accessible and remove sourceMappingURL comments from production bundles if sources should stay private." },
    tr: { title: "JavaScript içinde sourceMappingURL referansı", description: "Yakalanan JavaScript gövdesi bir source map'e referans veriyor. Kayıt sırasında istenmemiş olsa bile map herkese açık erişilebilir olabilir.", recommendation: "Referans verilen map'in herkese açık olup olmadığını kontrol edin ve kaynaklar gizli kalacaksa üretim paketlerinden sourceMappingURL yorumlarını kaldırın." }
  },
  "stack-trace-exposed": {
    severity: "medium", category: "info-disclosure",
    en: { title: "Stack trace or debug error exposed in response", description: "A captured response body contains a stack trace, SQL error or framework debug output. These reveal file paths, library versions, query structure and internal implementation details.", recommendation: "Return generic error messages to clients, log detailed exceptions server-side and disable debug/verbose error pages in production." },
    tr: { title: "Yanıtta yığın izi veya hata ayıklama hatası açığa çıkmış", description: "Yakalanan bir yanıt gövdesi yığın izi, SQL hatası veya framework hata ayıklama çıktısı içeriyor. Bunlar dosya yollarını, kütüphane sürümlerini, sorgu yapısını ve iç uygulama ayrıntılarını açığa çıkarır.", recommendation: "İstemcilere genel hata mesajları döndürün, ayrıntılı istisnaları sunucu tarafında loglayın ve üretimde hata ayıklama/ayrıntılı hata sayfalarını kapatın." }
  },
  "sensitive-file-requested": {
    severity: "medium", category: "info-disclosure",
    en: { title: "Sensitive file or backup requested", description: "A captured request targets a sensitive file or backup path such as .env, .git/HEAD, config.json, swagger.json or an archive/SQL dump. If the server returns 200, the file may be publicly exposed.", recommendation: "Block access to dotfiles, VCS metadata, backups, database dumps and internal API specs at the web server/CDN; move secrets to environment variables and verify the exposed path is not reachable." },
    tr: { title: "Hassas dosya veya yedek istendi", description: "Yakalanan bir istek .env, .git/HEAD, config.json, swagger.json ya da arşiv/SQL dökümü gibi hassas bir dosya veya yedek yolunu hedefliyor. Sunucu 200 döndürüyorsa dosya herkese açık olabilir.", recommendation: "Web sunucusu/CDN düzeyinde nokta dosyalarına, VCS meta verisine, yedeklere, veritabanı dökümlerine ve iç API belirtimlerine erişimi engelleyin; gizli değerleri ortam değişkenlerine taşıyın ve açığa çıkan yolun erişilemez olduğunu doğrulayın." }
  },
  "server-banner": {
    severity: "info", category: "info-disclosure",
    en: { title: "Server software banner disclosed", description: "A response exposes Server or X-Powered-By details, helping attackers fingerprint the stack and target known versions.", recommendation: "Suppress or genericise Server and X-Powered-By headers at the proxy/web server and keep software patched." },
    tr: { title: "Sunucu yazılımı bilgisi açığa çıkmış", description: "Bir yanıt Server veya X-Powered-By ayrıntılarını açığa çıkarıyor; bu saldırganların yığını tanımlamasına ve bilinen sürümleri hedeflemesine yardımcı olur.", recommendation: "Proxy/web sunucusunda Server ve X-Powered-By başlıklarını kaldırın veya genelleştirin ve yazılımı güncel tutun." }
  }
};

const LIMITATIONS = {
  en: [
    "Passive review only: BBTR never sends requests, exploits findings or verifies exploitability. Confirm each finding manually.",
    "Evidence is limited to data captured by the extension; truncated snapshots, disabled options and unloaded pages may hide issues.",
    "Main-document HTTP response headers are usually not captured; missing-header findings for the root page must be verified with curl/DevTools.",
    "Heuristic secret detection can miss obfuscated values and can rarely flag non-secret lookalikes; rotate anything real.",
    "Static HTML findings are based on regex parsing of captured markup, not a full browser DOM/CSSOM evaluation.",
    "Only test sites you own or are explicitly authorized to assess; never use this report as an attack tool against third parties."
  ],
  tr: [
    "Yalnızca pasif inceleme: BBTR istek göndermez, açığı sömürmez veya sömürülebilirliği doğrulamaz. Her bulguyu elle doğrulayın.",
    "Kanıtlar eklentinin yakaladığı verilerle sınırlıdır; kısaltılmış snapshot'lar, kapatılmış seçenekler ve yüklenmemiş sayfalar bulguları gizleyebilir.",
    "Ana doküman HTTP yanıt başlıkları genellikle yakalanmaz; kök sayfaya ait eksik başlık bulguları curl/DevTools ile doğrulanmalıdır.",
    "Sezgisel gizli değer tespiti gizlenmiş değerleri kaçırabilir ve nadiren gizli olmayan benzerleri işaretleyebilir; gerçek olan her şeyi döndürün.",
    "Statik HTML bulguları yakalanan biçimlendirmenin regex ile ayrıştırılmasına dayanır; tam tarayıcı DOM/CSSOM değerlendirmesi değildir.",
    "Yalnızca sahip olduğunuz veya açıkça yetkili olduğunuz siteleri test edin; bu raporu üçüncü taraflara karşı saldırı aracı olarak asla kullanmayın."
  ]
};

// normalizeLang() comes from ./i18n.mjs (20-language registry).

function maskValue(v) {
  const s = String(v ?? "");
  if (!s) return "(empty)";
  if (s.length <= 6) return "•".repeat(Math.max(3, Math.min(8, s.length)));
  return s.slice(0, 3) + "…" + s.slice(-2);
}

function cleanText(s, max = 220) {
  let out = String(s ?? "").replace(/[\u0000-\u001f\u007f]+/g, " ").replace(/\s+/g, " ").trim();
  if (out.length > max) out = out.slice(0, max - 1) + "…";
  return out;
}

function parseUrl(raw, base) {
  try {
    const u = new URL(String(raw), base || undefined);
    if (!["http:", "https:", "ws:", "wss:"].includes(u.protocol)) return null;
    return u;
  } catch {
    return null;
  }
}

function safeLocation(u) {
  if (!u) return "(invalid URL)";
  const parts = u.pathname.split("/").map((seg) => {
    if (seg.length > 64 || /^eyJ[A-Za-z0-9_-]{8,}/.test(seg)) return "…";
    return seg;
  });
  return u.origin + parts.join("/");
}

function hostKey(hostname) {
  const h = String(hostname || "").toLowerCase().replace(/\.$/, "");
  const parts = h.split(".");
  if (parts.length <= 2) return h;
  if (parts.length >= 3 && parts.at(-1).length === 2 && ["co", "com", "net", "org", "gov", "edu", "ac"].includes(parts.at(-2))) {
    return parts.slice(-3).join(".");
  }
  return parts.slice(-2).join(".");
}

const SECRET_PATTERNS = [
  { name: "private-key-block", re: /-----BEGIN (?:[A-Z0-9 ]+ )?PRIVATE KEY-----/g },
  { name: "aws-access-key-id", re: /\bAKIA[0-9A-Z]{16}\b/g },
  { name: "aws-secret-access-key", re: /(?:aws_secret_access_key|aws_secret_key)["']?\s*[:=]\s*["']?([A-Za-z0-9/+=]{30,})["']?/gi, group: 1 },
  { name: "google-api-key", re: /\bAIza[0-9A-Za-z_-]{20,}\b/g },
  { name: "github-token", re: /\b(?:ghp|gho|ghu|ghs|ghr)_[A-Za-z0-9]{20,}\b/g },
  { name: "github-fine-grained-token", re: /\bgithub_pat_[A-Za-z0-9_]{20,}\b/g },
  { name: "slack-token", re: /\bxox[abprs]-[A-Za-z0-9-]{10,}\b/g },
  { name: "stripe-secret-key", re: /\b(?:sk|rk)_(?:live|test)_[A-Za-z0-9]{16,}\b/g },
  { name: "openai-anthropic-key", re: /\bsk-(?:proj-|ant-|live-|test-)?[A-Za-z0-9_-]{20,}\b/g },
  { name: "jwt", re: /\beyJ[A-Za-z0-9_-]{8,}\.[A-Za-z0-9_-]{8,}\.[A-Za-z0-9_-]*/g },
  { name: "generic-secret-assignment", re: /(?:api[_-]?key|client[_-]?secret|secret[_-]?key|access[_-]?token|refresh[_-]?token|auth[_-]?token|password|passwd|private[_-]?key)["']?\s*[:=]\s*["']?([A-Za-z0-9_\-./+=]{8,})/gi, group: 1 }
];

const PLACEHOLDER_RE = /^(?:your[_-]?|example|changeme|placeholder|redacted|masked|undefined|null|true|false|process\.env|import\.meta|xxxx|\*{4}|•|\[masked)/i;

function scrubSecrets(text) {
  let out = String(text ?? "");
  for (const p of SECRET_PATTERNS) {
    p.re.lastIndex = 0;
    out = out.replace(p.re, (match, group1) => {
      const secret = p.group ? group1 : match;
      if (!secret || secret.length < 8) return match;
      if (p.name === "generic-secret-assignment" && PLACEHOLDER_RE.test(secret)) return match;
      return p.group ? match.replace(secret, maskValue(secret)) : maskValue(secret);
    });
    p.re.lastIndex = 0;
  }
  return out;
}

const JWT_RE = /\beyJ[A-Za-z0-9_-]{8,}\.[A-Za-z0-9_-]{8,}\.[A-Za-z0-9_-]*/g;
const LONG_JWT_SECONDS = 7 * 24 * 60 * 60;

function decodeJwtPart(part) {
  try {
    return JSON.parse(Buffer.from(part, "base64url").toString("utf8"));
  } catch {
    return null;
  }
}

function scanJwtText(text, add, location) {
  if (typeof text !== "string" || !text) return;
  JWT_RE.lastIndex = 0;
  let m, count = 0;
  const now = Math.floor(Date.now() / 1000);
  while ((m = JWT_RE.exec(text)) && count < 20) {
    const token = m[0];
    const parts = token.split(".");
    const header = decodeJwtPart(parts[0]);
    const payload = decodeJwtPart(parts[1]);
    if (!header || typeof header !== "object" || !payload || typeof payload !== "object") continue;
    const alg = typeof header.alg === "string" ? header.alg : "";
    const reasons = [];
    if (!alg || /^none$/i.test(alg)) reasons.push(alg ? "alg-none" : "missing-alg");
    const expNum = Number(payload.exp);
    const hasExp = payload.exp !== undefined && payload.exp !== null && Number.isFinite(expNum);
    if (!hasExp) reasons.push("missing-exp");
    else if (expNum - now > LONG_JWT_SECONDS) reasons.push("long-lived");
    if (!reasons.length) continue;
    const expText = hasExp ? new Date(expNum * 1000).toISOString() : "missing";
    add("jwt-long-lived", location, `token=${maskValue(token)} alg=${cleanText(alg || "missing", 20)} exp=${expText} reason=${reasons.join(",")}`);
    count++;
  }
  JWT_RE.lastIndex = 0;
}

const CREDENTIAL_WORDS = new Set(["password", "passwd", "pwd", "pass", "passphrase", "passcode", "token", "secret", "apikey", "otp", "totp", "mfa", "cvv", "cvc", "csc"]);
const PASSWORD_WORDS = new Set(["password", "passwd", "pwd", "pass", "passphrase", "passcode"]);
const CREDENTIAL_SUFFIX_RE = /(?:password|passwd|pwd|passphrase|passcode|token|secret|apikey|otp|totp|mfa|cvv|cvc|csc|creditcard|cardnumber|ccnumber|ccnum|securitycode|cardsecuritycode)$/;
const PASSWORD_SUFFIX_RE = /(?:password|passwd|pwd|passphrase|passcode)$/;

function fieldWords(field, includePlaceholder) {
  const parts = [field.name, field.id, field.autocomplete];
  if (includePlaceholder) parts.push(field.placeholder);
  return parts.filter(Boolean).join(" ")
    .replace(/([a-z0-9])([A-Z])/g, "$1 $2")
    .toLowerCase()
    .split(/[^a-z]+/)
    .filter(Boolean);
}

function wordsContainSequence(words, seq) {
  outer: for (let i = 0; i + seq.length <= words.length; i++) {
    for (let j = 0; j < seq.length; j++) if (words[i + j] !== seq[j]) continue outer;
    return true;
  }
  return false;
}

function fieldLabel(field) {
  if (!field || typeof field !== "object") return "";
  return cleanText(field.name || field.id || field.selector || field.type || "field", 40);
}

function isCredentialField(field) {
  if (!field || typeof field !== "object") return false;
  const type = String(field.type || "").toLowerCase();
  if (type === "password") return true;
  if (type === "hidden") return false;
  const words = fieldWords(field, true);
  if (words.some((w) => CREDENTIAL_WORDS.has(w))) return true;
  if (CREDENTIAL_SUFFIX_RE.test(words.join(""))) return true;
  return wordsContainSequence(words, ["api", "key"]) ||
    wordsContainSequence(words, ["credit", "card"]) ||
    wordsContainSequence(words, ["card", "number"]) ||
    wordsContainSequence(words, ["cc", "number"]) ||
    wordsContainSequence(words, ["cc", "num"]) ||
    wordsContainSequence(words, ["one", "time", "code"]) ||
    wordsContainSequence(words, ["one", "time", "password"]);
}

function isPasswordField(field) {
  if (!field || typeof field !== "object") return false;
  if (String(field.type || "").toLowerCase() === "password") return true;
  const words = fieldWords(field, false);
  if (words.some((w) => PASSWORD_WORDS.has(w))) return true;
  return PASSWORD_SUFFIX_RE.test(words.join(""));
}

const STACK_TRACE_PATTERNS = [
  { kind: "sql-error", re: /\bSQLSTATE\[[0-9A-Z]{5}\]|SQL syntax|(?:PostgreSQL|pg_query|SQLite3?::|sqlite3\.OperationalError|ORA-\d{5}|Microsoft OLE DB Provider for SQL Server|MySqlException|mysqli_sql_exception)/i },
  { kind: "python-traceback", re: /Traceback \(most recent call last\):|(?:^|\n)\s*File "[^"]+", line \d+, in / },
  { kind: "dotnet-exception", re: /\b(?:System|Microsoft)\.[A-Za-z0-9_.]+Exception\b|\b(?:NullReferenceException|SqlException|InvalidOperationException|ArgumentException)\b|(?:^|\n)\s+at [A-Za-z0-9_.<>`]+\([^)]*\) in [^\n]+:line \d+/ },
  { kind: "php-error", re: /\b(?:Fatal error|Parse error):\s|Uncaught (?:Exception|Error):|Whoops, looks like something went wrong|Symfony\\Component\\/i },
  { kind: "java-stacktrace", re: /\bjava\.[a-z0-9_.]+Exception\b|(?:^|\n)\s+at [a-z0-9_.]+\.[A-Za-z0-9_$]+\([A-Za-z0-9_$]+\.java:\d+\)/ },
  { kind: "node-stacktrace", re: /\n\s+at\s+(?:[A-Za-z0-9_.<>$]+\s+\()?(?:[^)\n]+):\d+:\d+\)?\s*(?:\n|$)|\bat Object\.<anonymous>/ },
  { kind: "framework-debug", re: /\b(?:Whoops|Ignition|Symfony\\Component\\|DEBUG\s*=\s*True|APP_DEBUG\s*=\s*true)\b|(?:^|\n)\s*(?:Fatal error|Warning):\s[^\n]+ on line \d+/i },
  { kind: "runtime-error", re: /\b(?:TypeError|ReferenceError|RangeError|SyntaxError): [^\n]{0,120}\s+at [^\n]+/ }
];

function sensitiveFilePath(u) {
  if (!u) return null;
  let path = u.pathname || "";
  try { path = decodeURIComponent(path); } catch {}
  path = path.toLowerCase();
  const segments = path.split("/").filter(Boolean);
  const base = segments.at(-1) || "";
  if (segments.includes(".git")) return ".git";
  if (segments.includes(".svn") || segments.includes(".hg")) return "vcs-metadata";
  if (segments.includes(".aws") || segments.includes(".ssh")) return "credential-store";
  if (base === ".ds_store") return ".DS_Store";
  if (/^\.env(?:\..+)?$/.test(base)) return ".env";
  if (/^(?:config|configuration|settings|appsettings)\.(?:json|ya?ml|xml|ini)$/.test(base)) return base;
  if (/^(?:swagger|openapi)\.(?:json|ya?ml)$/.test(base)) return base;
  if (/^(?:backup|db|database|dump|data|site|www)(?:[-_.][a-z0-9]+)*\.(?:zip|tar|gz|tgz|sql|bak|7z|rar)$/.test(base)) return base;
  if (/\.(?:sql|bak|old|orig|swp|save)$/.test(base)) return base;
  if (["phpinfo.php", "server-status", "server-info", "web.config"].includes(base) || /^wp-config\.php\.(?:bak|old|save)$/.test(base)) return base;
  return null;
}

function hasSensitiveResponseBody(text) {
  if (typeof text !== "string" || !text) return false;
  if (JWT_RE.test(text)) { JWT_RE.lastIndex = 0; return true; }
  JWT_RE.lastIndex = 0;
  for (const p of SECRET_PATTERNS) {
    p.re.lastIndex = 0;
    if (p.re.test(text)) { p.re.lastIndex = 0; return true; }
    p.re.lastIndex = 0;
  }
  if (/["'](?:access[_-]?token|refresh[_-]?token|id[_-]?token|token|password|passwd|pwd|api[_-]?key|client[_-]?secret|secret[_-]?key|session[_-]?id|session|authorization)["']\s*:/i.test(text)) return true;
  if (/(?:^|[?&])(?:access_token|refresh_token|id_token|token|password|passwd|pwd|api_key|apikey|sessionid|session_id)=/i.test(text)) return true;
  return false;
}

function scanSecretText(text, add, rule, location, limit = 40) {
  if (typeof text !== "string" || !text) return;
  let found = 0;
  for (const p of SECRET_PATTERNS) {
    if (found >= limit) break;
    p.re.lastIndex = 0;
    let m;
    while ((m = p.re.exec(text)) && found < limit) {
      const secret = p.group ? m[p.group] : m[0];
      if (!secret || secret.length < 8) continue;
      if (p.name === "generic-secret-assignment" && PLACEHOLDER_RE.test(secret)) continue;
      add(rule, location, `pattern=${p.name} preview=${maskValue(secret)}`);
      found++;
      if (m[0].length === 0) p.re.lastIndex++;
    }
    p.re.lastIndex = 0;
  }
}

function parseAttrs(raw) {
  const attrs = {};
  const re = /([^\s"'<>/=]+)(?:\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s"'=<>`]+)))?/g;
  let m, guard = 0;
  while ((m = re.exec(raw)) && guard++ < 80) {
    const key = m[1].toLowerCase();
    if (!(key in attrs)) attrs[key] = m[2] ?? m[3] ?? m[4] ?? "";
  }
  return attrs;
}

function headerEntries(headers) {
  if (!headers) return [];
  if (Array.isArray(headers)) {
    return headers.filter((h) => h && h.name != null).slice(0, 200).map((h) => [String(h.name), String(h.value ?? "")]);
  }
  if (typeof headers === "object") {
    return Object.entries(headers).slice(0, 200).map(([k, v]) => [String(k), Array.isArray(v) ? v.map(String).join(", ") : String(v ?? "")]);
  }
  return [];
}

function headerGet(headers, name) {
  const want = name.toLowerCase();
  for (const [k, v] of headerEntries(headers)) if (k.toLowerCase() === want) return v;
  return "";
}

function parseSetCookies(headers) {
  const out = [];
  for (const [k, v] of headerEntries(headers)) {
    if (k.toLowerCase() !== "set-cookie") continue;
    for (const part of String(v).split(/,(?=\s*[^;,=\s]+\s*=)/)) {
      const pieces = part.split(";");
      const first = pieces.shift() || "";
      const eq = first.indexOf("=");
      if (eq <= 0) continue;
      const attrs = { secure: false, httpOnly: false, sameSite: null, domain: "", path: "", hasDomain: false };
      for (const rawAttr of pieces) {
        const [rawName, ...rest] = rawAttr.trim().split("=");
        const an = rawName.toLowerCase();
        const av = rest.join("=").trim();
        if (an === "secure") attrs.secure = true;
        else if (an === "httponly") attrs.httpOnly = true;
        else if (an === "samesite") attrs.sameSite = av.toLowerCase();
        else if (an === "domain" && av) { attrs.domain = av.replace(/^\./, "").toLowerCase(); attrs.hasDomain = true; }
        else if (an === "path" && av) attrs.path = av;
      }
      out.push({ name: first.slice(0, eq).trim(), ...attrs, hostOnly: !attrs.hasDomain });
    }
  }
  return out;
}

const SENSITIVE_PARAM_RE = /^(?:access[_-]?token|refresh[_-]?token|id[_-]?token|token|auth(?:orization)?|api[_-]?key|apikey|key|client[_-]?secret|secret|password|passwd|pwd|session(?:id|_id)?|sig(?:nature)?|credential|private[_-]?key)$/i;
const SENSITIVE_HEADER_RE = /^(?:authorization|proxy-authorization|x-api-key|api-key|x-auth-token|x-access-token|x-goog-api-key|x-csrf-token|x-xsrf-token|cookie)$/i;
const SENSITIVE_KEY_RE = /(?:^|[_\-.$])(auth(?:orization)?|token|secret|passw(?:or)?d|passwd|pwd|api[_-]?key|apikey|jwt|session(?:id)?|credential|private[_-]?key|access[_-]?key|refresh[_-]?token)(?:$|[_\-.$])/i;

function normalizeKeyName(key) {
  return String(key).replace(/([a-z0-9])([A-Z])/g, "$1_$2").replace(/[^A-Za-z0-9]+/g, "_").replace(/^_+|_+$/g, "").toLowerCase();
}

function isSensitiveKeyName(key) {
  const k = normalizeKeyName(key);
  if (!k || k.length > 120) return false;
  return SENSITIVE_KEY_RE.test(k);
}

const LLM_HOSTS = [
  "api.openai.com", "api.anthropic.com", "generativelanguage.googleapis.com", "aiplatform.googleapis.com",
  "api.groq.com", "openrouter.ai", "api.mistral.ai", "api.cohere.ai", "api.deepseek.com",
  "api.together.xyz", "api.perplexity.ai", "api.x.ai", "api.fireworks.ai", "api.huggingface.co",
  "api-inference.huggingface.co", "api.replicate.com", "api.azure.com", "api.nvidia.com"
];

function isLlmHost(hostname) {
  const h = String(hostname || "").toLowerCase();
  if (LLM_HOSTS.includes(h)) return true;
  return /(^|\.)openai\.azure\.com$/.test(h) || /(^|\.)cognitiveservices\.azure\.com$/.test(h) || /(^|\.)ai\.cloudflare\.com$/.test(h);
}

export function auditArchive(archive, opts = {}) {
  const lang = normalizeLang(opts.lang);
  const events = Array.isArray(archive?.events) ? archive.events : [];
  const session = archive?.session && typeof archive.session === "object" ? archive.session : {};
  const baselineOrigins = [];
  for (const raw of [session.origin, ...(Array.isArray(session.origins) ? session.origins : [])]) {
    const u = parseUrl(raw);
    if (u) baselineOrigins.push(u.origin);
  }
  const primaryOrigin = baselineOrigins[0] || null;
  const primaryUrl = primaryOrigin ? parseUrl(primaryOrigin) : null;
  const pageHttps = primaryUrl?.protocol === "https:";
  const pageIsHttp = primaryUrl ? primaryUrl.protocol === "http:" : false;
  const originHostKey = primaryUrl ? hostKey(primaryUrl.hostname) : null;

  const collected = new Map();
  const add = (rule, location, detail, severityOverride) => {
    const meta = RULES[rule];
    if (!meta) throw new Error(`Unknown audit rule: ${rule}`);
    let bucket = collected.get(rule);
    if (!bucket) {
      bucket = { keys: new Set(), items: [] };
      collected.set(rule, bucket);
    }
    if (severityOverride && SEVERITIES.includes(severityOverride) && SEV_RANK[severityOverride] < SEV_RANK[bucket.severity || meta.severity]) {
      bucket.severity = severityOverride;
    }
    const loc = cleanText(location, 160);
    const det = cleanText(detail, 260);
    const key = loc + "\u0000" + det;
    if (bucket.keys.has(key)) return;
    bucket.keys.add(key);
    if (bucket.items.length < 200) bucket.items.push(`${loc} — ${det}`);
  };

  const origins = new Set(baselineOrigins);
  const thirdPartyDomains = new Set();
  const scriptDomains = new Set();
  const frameworks = new Set();
  const cookieNames = new Set();
  const seenCookieRules = new Set();
  let exchangeCount = 0;
  let formsCount = 0;

  const noteDomain = (u) => {
    if (!u) return;
    if (originHostKey && hostKey(u.hostname) !== originHostKey) thirdPartyDomains.add(u.hostname.toLowerCase());
  };

  const scanUrlSecrets = (u, source) => {
    if (!u) return;
    if (u.username || u.password) {
      add("secret-in-url", source, `param=userinfo value=${maskValue(u.username + ":" + u.password)}`);
    }
    try {
      for (const [k, v] of u.searchParams) {
        if (SENSITIVE_PARAM_RE.test(k) && v && v.length >= 3) {
          add("secret-in-url", source, `url=${safeLocation(u)} param=${cleanText(k, 40)} value=${maskValue(v)}`);
        }
      }
    } catch {}
    if (/\.map$/i.test(u.pathname)) {
      add("source-map-exposed", source, `url=${safeLocation(u)}`);
    }
  };

  const observeCookie = (c, source, contextHost) => {
    if (!c || typeof c !== "object" || !c.name) return;
    const rawName = String(c.name);
    const name = cleanText(c.name, 80);
    cookieNames.add(name);
    const rawDomain = typeof c.domain === "string" ? c.domain.trim() : "";
    const host = String(contextHost || (primaryUrl ? primaryUrl.hostname : "")).toLowerCase();
    const normalizedDomain = rawDomain.replace(/^\./, "").toLowerCase();
    const domain = cleanText(rawDomain || host || "", 80);
    const key = name + "|" + domain;
    if (typeof c.value === "string") scanJwtText(c.value, add, `cookie:"${name}"`);
    const hasDomainAttr = c.hostOnly === false || (typeof c.hostOnly !== "boolean" && (c.hasDomain === true || rawDomain.startsWith(".") || (!!host && !!normalizedDomain && normalizedDomain !== host)));
    const overbroadReasons = [];
    if (host && normalizedDomain && normalizedDomain !== host && host.endsWith("." + normalizedDomain)) overbroadReasons.push("parent-domain");
    if (rawName.startsWith("__Host-")) {
      if (c.secure !== true) overbroadReasons.push("__Host- missing Secure");
      if (String(c.path || "/") !== "/") overbroadReasons.push("__Host- invalid Path");
      if (hasDomainAttr) overbroadReasons.push("__Host- has Domain attribute");
    } else if (rawName.startsWith("__Secure-") && c.secure !== true) {
      overbroadReasons.push("__Secure- missing Secure");
    }
    if (overbroadReasons.length) {
      const rk = "overbroad|" + key;
      if (!seenCookieRules.has(rk)) {
        seenCookieRules.add(rk);
        add("cookie-overbroad-domain", source, `cookie="${name}" domain=${cleanText(normalizedDomain || domain, 80)} reason=${overbroadReasons.join(", ")}`);
      }
    }
    if (c.secure !== true) {
      const rk = "secure|" + key;
      if (!seenCookieRules.has(rk)) { seenCookieRules.add(rk); add("cookie-no-secure", source, `cookie="${name}" domain=${domain} secure=false`); }
    }
    if (c.httpOnly !== true) {
      const rk = "httponly|" + key;
      if (!seenCookieRules.has(rk)) { seenCookieRules.add(rk); add("cookie-no-httponly", source, `cookie="${name}" domain=${domain} httpOnly=false`); }
    }
    const ss = typeof c.sameSite === "string" ? c.sameSite.trim().toLowerCase() : "";
    if (!ss || ss === "unspecified" || ss === "null") {
      const rk = "samesite|" + key;
      if (!seenCookieRules.has(rk)) { seenCookieRules.add(rk); add("cookie-no-samesite", source, `cookie="${name}" domain=${domain} sameSite=unspecified`); }
    } else if (ss === "no_restriction" || ss === "none") {
      const rk = "samesitenone|" + key;
      if (!seenCookieRules.has(rk)) { seenCookieRules.add(rk); add("cookie-samesite-none", source, `cookie="${name}" domain=${domain} sameSite=None`); }
    }
  };

  const scanHeaders = (headers, urlLabel, urlObj, transport) => {
    const reqHeaders = transport === "request";
    if (reqHeaders) {
      for (const [name, value] of headerEntries(headers)) {
        if (!SENSITIVE_HEADER_RE.test(name)) continue;
        if (!value || !value.trim()) continue;
        if (/^cookie$/i.test(name)) {
          const count = String(value).split(";").filter((x) => x.includes("=")).length;
          add("secret-in-request-header", urlLabel, `header=Cookie value hidden (${count} cookie pair(s))`);
        } else {
          add("secret-in-request-header", urlLabel, `header=${cleanText(name, 40)} preview=${maskValue(value.replace(/^\s*Bearer\s+/i, "Bearer "))}`);
        }
      }
      return;
    }
    const u = urlObj;
    const acao = headerGet(headers, "access-control-allow-origin").trim();
    const acac = headerGet(headers, "access-control-allow-credentials").trim();
    if (acao === "*" && /^true$/i.test(acac)) {
      add("cors-wildcard-credentials", urlLabel, "Access-Control-Allow-Origin=* with Access-Control-Allow-Credentials=true");
    }
    if (acao.toLowerCase() === "null" && /^true$/i.test(acac)) {
      add("cors-null-origin-credentials", urlLabel, "Access-Control-Allow-Origin=null with Access-Control-Allow-Credentials=true");
    }
    for (const c of parseSetCookies(headers)) observeCookie({ ...c, domain: c.domain || u?.hostname || "", hostOnly: c.hasDomain ? false : true }, "set-cookie", u?.hostname);
    for (const [name, value] of headerEntries(headers)) {
      const lname = name.toLowerCase();
      if ((lname === "server" || lname === "x-powered-by") && value.trim()) {
        let safe = value;
        for (const p of SECRET_PATTERNS) {
          p.re.lastIndex = 0;
          safe = safe.replace(p.re, (m, g1) => maskValue(g1 || m));
        }
        add("server-banner", urlLabel, `header=${cleanText(name, 30)} value=${cleanText(safe, 80)}`);
      }
    }
    const ctype = headerGet(headers, "content-type").toLowerCase();
    const isHtml = ctype.includes("text/html") || (!ctype.trim() && /\.html?$/i.test(u?.pathname || ""));
    if (isHtml && headerEntries(headers).length) {
      const csp = headerGet(headers, "content-security-policy").toLowerCase();
      const missing = [];
      if (!headerGet(headers, "x-content-type-options").trim()) missing.push("x-content-type-options");
      if (!headerGet(headers, "referrer-policy").trim()) missing.push("referrer-policy");
      const frameOk = /frame-ancestors/i.test(csp) || !!headerGet(headers, "x-frame-options").trim();
      if (!frameOk) missing.push("frame protection (CSP frame-ancestors / x-frame-options)");
      if (!csp.trim()) missing.push("content-security-policy");
      if (missing.length) add("missing-security-headers", urlLabel, `missing: ${missing.join(", ")}`);
    }
  };

  const scanStructuredSensitiveKeys = (text, rule, location) => {
    if (typeof text !== "string" || text.length > 400000) return;
    const trimmed = text.trim();
    if (!trimmed) return;
    let parsed = null, parsedOk = false;
    if ((trimmed.startsWith("{") && trimmed.endsWith("}")) || (trimmed.startsWith("[") && trimmed.endsWith("]"))) {
      try { parsed = JSON.parse(trimmed); parsedOk = true; } catch {}
    }
    if (parsedOk) {
      let nodes = 0, hits = 0;
      const visit = (v, depth) => {
        if (hits >= 25 || nodes++ > 3000 || depth > 8 || !v || typeof v !== "object") return;
        if (Array.isArray(v)) { for (const item of v.slice(0, 200)) visit(item, depth + 1); return; }
        for (const [k, val] of Object.entries(v).slice(0, 200)) {
          if (isSensitiveKeyName(k) && typeof val === "string" && val.length >= 4) {
            add(rule, location, `field=${cleanText(k, 60)} value=${maskValue(val)}`);
            hits++;
          } else if (isSensitiveKeyName(k) && typeof val === "number" && String(val).length >= 6) {
            add(rule, location, `field=${cleanText(k, 60)} value=${maskValue(String(val))}`);
            hits++;
          } else if (val && typeof val === "object") visit(val, depth + 1);
        }
      };
      visit(parsed, 0);
      return;
    }
    if (/^[A-Za-z0-9_%+.:-]+=[^&]*(?:&[A-Za-z0-9_%+.:-]+=[^&]*)*$/.test(trimmed) && trimmed.includes("=")) {
      try {
        for (const [k, v] of new URLSearchParams(trimmed)) {
          if (SENSITIVE_PARAM_RE.test(k) && v && v.length >= 3) add(rule, location, `field=${cleanText(k, 60)} value=${maskValue(v)}`);
        }
      } catch {}
    }
  };

  const scanHtml = (html, rawUrl, baseOrigin) => {
    if (typeof html !== "string" || !html) return;
    const pageU = parseUrl(rawUrl || baseOrigin?.href || "", baseOrigin?.href);
    const pageOrigin = baseOrigin || (pageU ? new URL(pageU.origin) : null);
    const pageIsHttps = pageOrigin?.protocol === "https:";
    const baseHref = pageU ? pageU.href : pageOrigin?.href || "https://invalid.local/";
    const loc = "html:" + safeLocation(pageU);
    scanSecretText(html, add, "secret-in-html", loc);
    scanJwtText(html, add, loc);

    let cspFound = false, hasPassword = false, tagCount = 0;
    const tagRe = /<([a-zA-Z][a-zA-Z0-9:-]*)\b([^>]*)>/g;
    let m;
    while ((m = tagRe.exec(html)) && tagCount++ < 30000) {
      const tag = m[1].toLowerCase();
      const attrs = parseAttrs(m[2] || "");
      if (tag === "meta" && String(attrs["http-equiv"] || "").toLowerCase() === "content-security-policy") {
        const content = String(attrs.content || "");
        if (content.trim()) {
          cspFound = true;
          const lower = content.toLowerCase();
          const weakParts = [];
          if (lower.includes("'unsafe-inline'")) weakParts.push("'unsafe-inline'");
          if (lower.includes("'unsafe-eval'")) weakParts.push("'unsafe-eval'");
          if (/(?:^|[\s;])(?:\*|https?:|data:)(?:$|[\s;])/.test(lower)) weakParts.push("broad source wildcard/scheme");
          if (weakParts.length) add("weak-csp", loc, `directives allow: ${weakParts.join(", ")}`);
        }
      } else if (tag === "input" && String(attrs.type || "").toLowerCase() === "password") {
        hasPassword = true;
      } else if (tag === "form" && attrs.action) {
        const u = parseUrl(attrs.action, baseHref);
        if (u && u.protocol === "http:" && pageIsHttps) add("insecure-form-action", loc, `form action=${cleanText(attrs.action, 120)}`);
      } else if (tag === "a" && String(attrs.target || "").toLowerCase() === "_blank") {
        const rel = String(attrs.rel || "").toLowerCase();
        if (!/\b(?:noopener|noreferrer)\b/.test(rel)) {
          const href = attrs.href ? safeLocation(parseUrl(attrs.href, baseHref)) : "(no href)";
          add("unsafe-blank", loc, `target=_blank without noopener href=${cleanText(href, 120)}`);
        }
      }

      let resourceKind = null, rawRes = "", active = false, sriRelevant = false;
      if (tag === "script" && attrs.src) { resourceKind = "script"; rawRes = attrs.src; active = true; sriRelevant = true; }
      else if (tag === "link" && attrs.href) {
        const rel = String(attrs.rel || "").toLowerCase().split(/\s+/);
        if (rel.includes("stylesheet")) { resourceKind = "stylesheet"; rawRes = attrs.href; active = true; sriRelevant = true; }
        else if (rel.some((r) => ["preload", "modulepreload"].includes(r)) && String(attrs.as || "").toLowerCase() === "script") { resourceKind = "preload-script"; rawRes = attrs.href; sriRelevant = true; }
        else if (rel.some((r) => ["icon", "apple-touch-icon", "manifest"].includes(r))) { resourceKind = "link"; rawRes = attrs.href; }
      } else if (tag === "iframe" && attrs.src) { resourceKind = "iframe"; rawRes = attrs.src; active = true; }
      else if (tag === "object" && attrs.data) { resourceKind = "object"; rawRes = attrs.data; active = true; }
      else if (tag === "embed" && attrs.src) { resourceKind = "embed"; rawRes = attrs.src; active = true; }
      else if (tag === "img" && (attrs.src || attrs.srcset)) { resourceKind = "img"; rawRes = attrs.src || String(attrs.srcset || "").split(",")[0].trim().split(/\s+/)[0]; }
      else if ((tag === "video" || tag === "audio" || tag === "source" || tag === "track") && attrs.src) { resourceKind = tag; rawRes = attrs.src; }
      if (!resourceKind || !rawRes) continue;
      const u = parseUrl(rawRes, baseHref);
      if (!u || !["http:", "https:"].includes(u.protocol)) continue;
      noteDomain(u);
      if (resourceKind === "script" && u.hostname) scriptDomains.add(u.hostname.toLowerCase());
      if (pageIsHttps && u.protocol === "http:") {
        if (active) add("mixed-content", loc, `<${tag}${resourceKind !== tag ? ` data-resource="${resourceKind}"` : ""}> over http:// source=${safeLocation(u)}`);
        else add("mixed-passive-content", loc, `<${tag}> over http:// source=${safeLocation(u)}`);
      }
      if (sriRelevant && u.protocol === "https:" && pageOrigin && u.origin !== pageOrigin.origin) {
        const integrity = String(attrs.integrity || "").trim();
        if (!integrity) add("missing-sri", loc, `<${tag}> cross-origin source=${safeLocation(u)} has no integrity attribute`);
      }
    }
    const formRe = /<form\b([^>]*)>([\s\S]*?)<\/form>/gi;
    let formMatch, formGuard = 0;
    while ((formMatch = formRe.exec(html)) && formGuard++ < 200) {
      const formAttrs = parseAttrs(formMatch[1] || "");
      const method = String(formAttrs.method || "get").trim().toLowerCase();
      const actionRaw = String(formAttrs.action || "").trim();
      const actionU = actionRaw ? parseUrl(actionRaw, baseHref) : pageU;
      const fields = [];
      const fieldRe = /<(?:input|textarea|select)\b([^>]*)>/gi;
      let fieldMatch, fieldGuard = 0;
      while ((fieldMatch = fieldRe.exec(formMatch[2] || "")) && fieldGuard++ < 300) {
        const a = parseAttrs(fieldMatch[1] || "");
        const type = String(a.type || "").toLowerCase();
        if (type === "hidden") continue;
        fields.push({ tag: "input", type, name: a.name, id: a.id, autocomplete: a.autocomplete, placeholder: a.placeholder });
      }
      const credentialFields = fields.filter(isCredentialField);
      const passwordFields = fields.filter(isPasswordField);
      const fieldNames = credentialFields.slice(0, 5).map(fieldLabel).filter(Boolean).join(",");
      if (credentialFields.length && method === "get") {
        const actionLabel = actionRaw && actionU ? safeLocation(actionU) : "(current URL)";
        add("password-form-get", loc, `form method=get action=${cleanText(actionLabel, 120)} fields=${fieldNames || "credential-field"}`);
      }
      if (passwordFields.length && actionU && pageOrigin && ["http:", "https:"].includes(actionU.protocol) && actionU.origin !== pageOrigin.origin) {
        add("cross-origin-password-form", loc, `form action=${cleanText(safeLocation(actionU), 120)} pageOrigin=${pageOrigin.origin} method=${method || "get"}`);
      }
    }
    if (!cspFound) add("missing-csp", loc, "no <meta http-equiv=\"Content-Security-Policy\"> found in HTML snapshot");
    if (pageIsHttp && hasPassword) add("password-form-over-http", loc, "password input on http:// page");
  };

  const scanStorageStore = (storeName, store, loc) => {
    if (!store || typeof store !== "object" || store.unavailable) return;
    const values = store.values && typeof store.values === "object" && !Array.isArray(store.values) ? store.values : null;
    const keys = Array.isArray(store.keys) ? store.keys : [];
    const allKeys = new Set(keys.slice(0, 2000).map(String));
    if (values) for (const k of Object.keys(values).slice(0, 2000)) allKeys.add(k);
    for (const key of allKeys) {
      if (!isSensitiveKeyName(key)) continue;
      if (values && typeof values[key] === "string" && values[key] === "") continue;
      const friendly = values && typeof values[key] === "string"
        ? `key="${cleanText(key, 80)}" valueLength=${values[key].length} valueHidden=true`
        : `key="${cleanText(key, 80)}" valueHidden=true`;
      add("secret-in-storage-key", `${storeName}:${loc}`, friendly);
    }
    if (values) {
      for (const [k, v] of Object.entries(values).slice(0, 2000)) {
        let text = typeof v === "string" ? v : "";
        if (!text) { try { text = JSON.stringify(v); } catch { text = ""; } }
        if (!text) continue;
        const storageLoc = `${storeName}:${loc}:${cleanText(k, 50)}`;
        scanSecretText(typeof text === "string" ? text.slice(0, 200000) : "", add, "secret-in-storage-value", storageLoc, 20);
        scanJwtText(typeof text === "string" ? text.slice(0, 200000) : "", add, storageLoc);
      }
    }
  };

  const sensitiveFileRequests = new Map();
  const noteSensitiveFile = (u, method, status, source) => {
    const file = sensitiveFilePath(u);
    if (!file) return;
    const m = cleanText(String(method || "GET").toUpperCase(), 12);
    const key = m + " " + u.origin + u.pathname;
    const statusNum = Number(status);
    const st = Number.isFinite(statusNum) && statusNum > 0 ? statusNum : null;
    const prev = sensitiveFileRequests.get(key);
    if (!prev) {
      sensitiveFileRequests.set(key, { u, file, method: m, status: st, source });
      return;
    }
    if (st !== null) { prev.status = st; prev.source = source; }
  };

  const scanExchange = (e, d) => {
    exchangeCount++;
    const u = parseUrl(d.url || "");
    if (u) noteDomain(u);
    const method = cleanText(String(d.method || "GET").toUpperCase(), 12);
    const label = `exchange ${method} ${safeLocation(u)}`;
    if (u) noteSensitiveFile(u, method, d.status, "exchange");
    if (pageHttps && u && (u.protocol === "http:" || u.protocol === "ws:")) {
      add("mixed-content-request", label, `target protocol=${u.protocol}`);
    }
    scanUrlSecrets(u, label);
    scanJwtText(d.url || "", add, label);
    scanHeaders(d.requestHeaders, label, u, "request");
    scanHeaders(d.responseHeaders, label, u, "response");
    for (const [name, value] of [...headerEntries(d.requestHeaders), ...headerEntries(d.responseHeaders)]) {
      scanJwtText(String(value || ""), add, `${label} header=${cleanText(name, 40)}`);
    }
    const reqBody = typeof d.requestBody === "string" ? d.requestBody : "";
    if (reqBody) {
      scanSecretText(reqBody.slice(0, 300000), add, "secret-in-request-body", label);
      scanStructuredSensitiveKeys(reqBody, "secret-in-request-body", label);
      scanJwtText(reqBody.slice(0, 300000), add, label);
    }
    const resBody = typeof d.responseBody === "string" ? d.responseBody : "";
    if (resBody) {
      scanSecretText(resBody.slice(0, 300000), add, "secret-in-response-body", label);
      scanJwtText(resBody.slice(0, 300000), add, label);
      if (/sourceMappingURL=/i.test(resBody)) add("source-map-reference", label, "response body contains sourceMappingURL");
      for (const { kind, re } of STACK_TRACE_PATTERNS) {
        const match = re.exec(resBody.slice(0, 300000));
        if (match) {
          add("stack-trace-exposed", label, `pattern=${kind} status=${d.status ?? "unknown"} snippet=${cleanText(scrubSecrets(match[0]), 120)}`);
          break;
        }
      }
    }
    const reqHasCredential = headerEntries(d.requestHeaders).some(([k, v]) => SENSITIVE_HEADER_RE.test(k) && String(v ?? "").trim().length > 0);
    let reqHasQueryCredential = false;
    try {
      for (const [k, v] of u?.searchParams || []) if (SENSITIVE_PARAM_RE.test(k) && v) reqHasQueryCredential = true;
    } catch {}
    const resHasSetCookie = parseSetCookies(d.responseHeaders).length > 0;
    const resHasSensitiveBody = hasSensitiveResponseBody(resBody);
    if (reqHasCredential || reqHasQueryCredential || resHasSetCookie || resHasSensitiveBody) {
      const cacheControl = headerGet(d.responseHeaders, "cache-control");
      const lc = cacheControl.toLowerCase();
      const noStore = /\bno-store\b/.test(lc);
      const publicCache = /\bpublic\b/.test(lc);
      const maxAgeMatch = /\b(?:s-maxage|max-age)\s*=\s*(\d+)/i.exec(lc);
      const maxAge = maxAgeMatch ? Number(maxAgeMatch[1]) : 0;
      if (!noStore || publicCache || maxAge > 0) {
        const reasons = [];
        if (!noStore) reasons.push("missing-no-store");
        if (publicCache) reasons.push("public");
        if (maxAge > 0) reasons.push("max-age");
        add("sensitive-response-cacheable", label, `cache-control=${cleanText(cacheControl || "(missing)", 120)} reason=${reasons.join(",")}`);
      }
    }
    if (u && isLlmHost(u.hostname)) {
      const hasAuthHeader = headerEntries(d.requestHeaders).some(([k, v]) => /^(?:authorization|x-api-key|api-key|x-goog-api-key|x-auth-token)$/i.test(k) && String(v || "").trim().length > 0);
      let hasKeyQuery = false;
      try { for (const [k, v] of u.searchParams) if (/^(?:key|api_key|apikey|access_token|token)$/i.test(k) && v) hasKeyQuery = true; } catch {}
      add("client-side-llm-api", `host=${u.hostname.toLowerCase()} endpoint=${safeLocation(u)}`, `provider endpoint called from browser (method=${method})`);
      if (hasAuthHeader || hasKeyQuery) {
        add("client-side-llm-api-key", `host=${u.hostname.toLowerCase()} endpoint=${safeLocation(u)}`, hasAuthHeader ? "provider credential sent in request header (value hidden)" : "provider credential sent in URL query parameter (value hidden)");
      }
    }
  };

  for (const e of events) {
    if (!e || typeof e !== "object") continue;
    const d = e.data && typeof e.data === "object" ? e.data : {};
    if (e.category === "dom" && e.kind === "html") {
      scanHtml(d.html, d.url, primaryUrl);
    } else if (e.category === "network") {
      if (e.kind === "exchange") {
        scanExchange(e, d);
      } else {
        const u = parseUrl(d.url || "");
        if (u) {
          noteDomain(u);
          scanUrlSecrets(u, `network:${e.kind}`);
          noteSensitiveFile(u, d.method || "GET", d.status, `network:${e.kind}`);
          const label = `network:${e.kind} ${String(d.method || "GET").toUpperCase()} ${safeLocation(u)}`;
          if (pageHttps && (u.protocol === "http:" || u.protocol === "ws:")) add("mixed-content-request", label, `target protocol=${u.protocol}`);
          if (/\.map$/i.test(u.pathname)) add("source-map-exposed", `network:${e.kind}`, `url=${safeLocation(u)}`);
        }
      }
    } else if (e.category === "navigation") {
      const u = parseUrl(d.url || "");
      if (u && ["page", "route-change", "environment"].includes(e.kind)) origins.add(u.origin);
      if (u) noteSensitiveFile(u, "GET", null, `navigation:${e.kind}`);
      if (d.url && typeof d.url === "string") scanUrlSecrets(u, `navigation:${e.kind}`);
    } else if (e.category === "storage") {
      if (e.kind === "inventory" || e.kind === "environment") {
        scanStorageStore("localStorage", d.local, "inventory");
        scanStorageStore("sessionStorage", d.session, "inventory");
      } else if (e.kind === "indexeddb-data" && Array.isArray(d.databases)) {
        for (const db of d.databases.slice(0, 60)) {
          let text = "";
          try { text = JSON.stringify(db); } catch { continue; }
          if (!text) continue;
          const idbLoc = `indexedDB:${cleanText(db.name || "?", 60)}`;
          scanSecretText(text.slice(0, 300000), add, "secret-in-storage-value", idbLoc, 25);
          scanJwtText(text.slice(0, 300000), add, idbLoc);
        }
      }
    } else if (e.category === "cookies") {
      if (Array.isArray(d.cookies)) {
        for (const c of d.cookies.slice(0, 500)) observeCookie(c, `cookies:${e.kind}`, primaryUrl?.hostname);
      } else if (d.cookie) {
        observeCookie(d.cookie, `cookies:${e.kind}`, primaryUrl?.hostname);
      }
    } else if (e.category === "forms") {
      if (e.kind === "snapshot" || e.kind === "submit") {
        formsCount++;
        const fields = Array.isArray(d.fields) ? d.fields : [];
        if (pageIsHttp && fields.some((f) => f && String(f.type || "").toLowerCase() === "password")) {
          add("password-form-over-http", `forms:${e.kind}`, "password field captured on http:// page");
        }
        const action = d.form?.action || d.action || "";
        const formMethod = String(d.form?.method || d.method || "get").trim().toLowerCase();
        const actionBase = d.url || primaryOrigin + "/";
        const actionU = action ? parseUrl(action, actionBase) : null;
        if (action && pageHttps) {
          const au = parseUrl(action, primaryOrigin + "/");
          if (au && au.protocol === "http:") add("insecure-form-action", `forms:${e.kind}`, `form action=${cleanText(action, 120)}`);
        }
        if (e.kind === "submit" && formMethod === "get" && fields.some(isCredentialField)) {
          const labels = fields.filter(isCredentialField).slice(0, 5).map(fieldLabel).filter(Boolean).join(",");
          add("password-form-get", `forms:${e.kind}`, `form method=get action=${cleanText(action ? safeLocation(actionU) : "(current URL)", 120)} fields=${labels || "credential-field"}`);
        }
        const submitPageU = parseUrl(d.url || "", primaryOrigin + "/") || primaryUrl;
        if (fields.some(isPasswordField) && actionU && submitPageU && ["http:", "https:"].includes(actionU.protocol) && actionU.origin !== submitPageU.origin) {
          add("cross-origin-password-form", `forms:${e.kind}`, `form action=${cleanText(safeLocation(actionU), 120)} pageOrigin=${submitPageU.origin} method=${formMethod || "get"}`);
        }
      }
    } else if (e.category === "framework") {
      const fw = typeof d.framework === "string" ? d.framework : String(e.kind || "");
      if (fw) frameworks.add(fw);
      let text = "";
      try { text = JSON.stringify(d); } catch {}
      if (text && text !== "{}") {
        const fwLoc = `framework:${cleanText(fw || "unknown", 40)}`;
        scanSecretText(text.slice(0, 250000), add, "secret-in-framework-state", fwLoc, 30);
        scanJwtText(text.slice(0, 250000), add, fwLoc);
      }
    }
  }

  if (primaryUrl && primaryUrl.protocol === "http:") {
    const host = primaryUrl.hostname;
    const isLocal = host === "localhost" || host === "127.0.0.1" || host === "::1" || host === "[::1]";
    add("insecure-origin", `origin=${primaryOrigin}`, isLocal ? "http:// origin (local test host; still unencrypted)" : "http:// origin without transport encryption");
  }

  for (const info of sensitiveFileRequests.values()) {
    const st = info.status === null ? "unknown" : String(info.status);
    const accessible = info.status !== null && info.status >= 200 && info.status < 300;
    add("sensitive-file-requested", `request ${info.method} ${safeLocation(info.u)}`, `file=${cleanText(info.file, 80)} status=${st} source=${info.source}`, accessible ? "high" : "medium");
  }

  const minSeverity = SEVERITIES.includes(opts.minSeverity) ? opts.minSeverity : "info";
  const maxRank = SEV_RANK[minSeverity];
  const findings = [];
  for (const [rule, bucket] of collected) {
    const meta = RULES[rule];
    const severity = bucket.severity || meta.severity;
    if (SEV_RANK[severity] > maxRank) continue;
    const loc = meta[lang] || meta.en;
    const evidence = bucket.items.slice(0, MAX_EVIDENCE);
    if (bucket.items.length > MAX_EVIDENCE) evidence.push(`… +${bucket.items.length - MAX_EVIDENCE} more`);
    findings.push({
      rule,
      severity,
      category: meta.category,
      title: loc.title,
      description: loc.description,
      recommendation: loc.recommendation,
      occurrences: bucket.items.length,
      evidence
    });
  }
  findings.sort((a, b) => SEV_RANK[a.severity] - SEV_RANK[b.severity] || a.rule.localeCompare(b.rule));

  const counts = Object.fromEntries(SEVERITIES.map((s) => [s, 0]));
  for (const f of findings) counts[f.severity]++;

  return {
    generatedAt: new Date().toISOString(),
    tool: { name: "BBTR Web Inspector passive security audit", version: "8.3.0", mode: "passive-offline" },
    archive: archive?.archivePath || null,
    lang,
    session: {
      id: session.id ?? null,
      origin: session.origin ?? null,
      origins: [...origins].slice(0, 30),
      startedAt: Number.isFinite(Number(session.startedAt)) ? new Date(Number(session.startedAt)).toISOString() : null,
      endedAt: session.endedAt ? new Date(Number(session.endedAt)).toISOString() : null,
      captureMode: session.options?.captureMode ?? null
    },
    minSeverity,
    counts,
    totalFindings: findings.length,
    findings,
    inventory: {
      originCount: origins.size,
      origins: [...origins].slice(0, 30),
      thirdPartyDomains: [...thirdPartyDomains].sort().slice(0, 100),
      scriptDomains: [...scriptDomains].sort().slice(0, 100),
      exchanges: exchangeCount,
      cookies: cookieNames.size,
      forms: formsCount,
      frameworks: [...frameworks].sort()
    },
    limitations: LIMITATIONS[lang] || LIMITATIONS.en
  };
}

export function formatAuditJson(result) {
  return JSON.stringify(result, null, 2);
}

export function listAuditRules(lang = "en") {
  const l = normalizeLang(lang);
  return Object.entries(RULES).map(([rule, meta]) => {
    const loc = meta[l] || meta.en;
    return {
      rule,
      severity: meta.severity,
      category: meta.category,
      title: loc.title,
      description: loc.description,
      recommendation: loc.recommendation
    };
  });
}

export { normalizeLang, isSupportedLang, LANGUAGE_CODES, LANGUAGES, maskValue };
