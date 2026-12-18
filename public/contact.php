<?php
/**
 * Orvalta contact / callback / newsletter form handler.
 *
 * Runs on the cPanel host (PHP 7.4+). The static site posts its forms here
 * and gets JSON back. Mail is sent with PHP mail(), which cPanel routes through
 * the server's mail system. Upload this file next to index.html in public_html.
 */

declare(strict_types=1);

// ------------------------------------------------------------------ settings
const MAIL_TO       = 'info@orvalta.com';
const MAIL_FROM     = 'website@orvalta.com';   // must be an address on the orvalta.com domain
const SITE_NAME     = 'Orvalta website';
const ALLOWED_HOSTS = ['orvalta.com', 'www.orvalta.com'];
const MAX_PER_HOUR  = 10;                       // per IP
const MAX_UPLOAD_BYTES = 8 * 1024 * 1024;       // artwork upload limit
const ALLOWED_UPLOADS  = ['pdf', 'png', 'jpg', 'jpeg', 'webp', 'svg', 'ai', 'eps', 'psd'];

// Private settings live outside public_html so they never ship with the site:
//   /home/<cpanel-user>/orvalta-config.php
//   <?php return ['turnstile_secret' => 'your-secret-key'];
// With no secret set, the Turnstile check is skipped.
$config = [];
$configFile = dirname(__DIR__) . '/orvalta-config.php';
if (is_file($configFile)) {
    $loaded = include $configFile;
    if (is_array($loaded)) {
        $config = $loaded;
    }
}

header('Content-Type: application/json; charset=utf-8');
header('X-Content-Type-Options: nosniff');

function respond(int $status, bool $ok, string $message): void
{
    http_response_code($status);
    echo json_encode(['ok' => $ok, 'message' => $message]);
    exit;
}

function field(string $name, int $max = 2000): string
{
    $v = isset($_POST[$name]) && is_string($_POST[$name]) ? trim($_POST[$name]) : '';
    $v = str_replace("\0", '', $v);
    return mb_substr($v, 0, $max);
}

function one_line(string $v): string
{
    return trim(preg_replace('/[\r\n]+/', ' ', $v));
}

if ($_SERVER['REQUEST_METHOD'] !== 'POST') {
    respond(405, false, 'Method not allowed.');
}

// Only accept posts from our own pages.
$origin = $_SERVER['HTTP_ORIGIN'] ?? ($_SERVER['HTTP_REFERER'] ?? '');
$host = $origin ? strtolower((string) parse_url($origin, PHP_URL_HOST)) : '';
if ($host !== '' && !in_array($host, ALLOWED_HOSTS, true)) {
    respond(403, false, 'Forbidden.');
}

// Honeypot: real people never fill this hidden field.
if (field('website') !== '') {
    respond(200, true, 'Thank you for your message. We will call you back soon.');
}

// Visitor IP. The site sits behind Cloudflare, so REMOTE_ADDR is a Cloudflare edge.
$ip = $_SERVER['HTTP_CF_CONNECTING_IP'] ?? ($_SERVER['REMOTE_ADDR'] ?? 'unknown');
if (!filter_var($ip, FILTER_VALIDATE_IP)) {
    $ip = $_SERVER['REMOTE_ADDR'] ?? 'unknown';
}

// Cloudflare Turnstile check.
$turnstileSecret = (string) ($config['turnstile_secret'] ?? '');
if ($turnstileSecret !== '') {
    $token = field('cf-turnstile-response', 2048);
    if ($token === '') {
        respond(403, false, 'Please confirm you are not a robot and try again.');
    }
    $ch = curl_init('https://challenges.cloudflare.com/turnstile/v0/siteverify');
    curl_setopt_array($ch, [
        CURLOPT_POST           => true,
        CURLOPT_POSTFIELDS     => http_build_query(['secret' => $turnstileSecret, 'response' => $token, 'remoteip' => $ip]),
        CURLOPT_RETURNTRANSFER => true,
        CURLOPT_TIMEOUT        => 10,
    ]);
    $raw = curl_exec($ch);
    curl_close($ch);
    $result = is_string($raw) ? json_decode($raw, true) : null;
    if (!is_array($result) || empty($result['success'])) {
        respond(403, false, 'We could not confirm you are not a robot. Please refresh the page and try again.');
    }
}

// Simple per-IP rate limit using a temp file.
$rlFile = sys_get_temp_dir() . '/orvalta_form_' . md5($ip);
$now = time();
$hits = [];
if (is_file($rlFile)) {
    $hits = array_filter(array_map('intval', explode(',', (string) file_get_contents($rlFile))), fn($t) => $t > $now - 3600);
}
if (count($hits) >= MAX_PER_HOUR) {
    respond(429, false, 'Too many messages. Please try again later or call us.');
}
$hits[] = $now;
@file_put_contents($rlFile, implode(',', $hits), LOCK_EX);

$type = field('form_type', 20);
$type = in_array($type, ['newsletter', 'quote'], true) ? $type : 'contact';
$attachment = null;   // ['name' => ..., 'type' => ..., 'data' => ...]

if ($type === 'newsletter') {
    $email = one_line(field('email', 254));
    if (!filter_var($email, FILTER_VALIDATE_EMAIL)) {
        respond(422, false, 'Please enter a valid email address.');
    }
    $subject = SITE_NAME . ': new community signup';
    $body = "Someone registered in the community from the website footer.\n\nEmail: {$email}\n";
    $replyTo = $email;
} elseif ($type === 'quote') {
    $name     = one_line(field('your-name', 200));
    $phone    = one_line(field('your-phone', 60));
    $email    = one_line(field('your-email', 254));
    $product  = one_line(field('your-product', 200));
    $quantity = one_line(field('your-quantity', 60));
    $deadline = one_line(field('your-deadline', 20));
    $message  = field('your-message', 5000);

    if ($name === '' || strlen(preg_replace('/\D/', '', $phone)) < 6) {
        respond(422, false, 'Please enter your name and a phone or WhatsApp number.');
    }
    if ($email !== '' && !filter_var($email, FILTER_VALIDATE_EMAIL)) {
        respond(422, false, 'Please enter a valid email address, or leave it empty.');
    }
    if ($deadline !== '' && !preg_match('/^\d{4}-\d{2}-\d{2}$/', $deadline)) {
        $deadline = '';
    }

    // Optional artwork upload, attached to the email.
    if (isset($_FILES['artwork']) && is_array($_FILES['artwork']) && ($_FILES['artwork']['error'] ?? UPLOAD_ERR_NO_FILE) !== UPLOAD_ERR_NO_FILE) {
        $file = $_FILES['artwork'];
        if ($file['error'] === UPLOAD_ERR_INI_SIZE || $file['error'] === UPLOAD_ERR_FORM_SIZE || $file['size'] > MAX_UPLOAD_BYTES) {
            respond(422, false, 'The file is too big. Please send a file under 8 MB, or send it on WhatsApp.');
        }
        if ($file['error'] !== UPLOAD_ERR_OK || !is_uploaded_file($file['tmp_name'])) {
            respond(422, false, 'The file could not be uploaded. Please try again or send it on WhatsApp.');
        }
        $ext = strtolower(pathinfo((string) $file['name'], PATHINFO_EXTENSION));
        if (!in_array($ext, ALLOWED_UPLOADS, true)) {
            respond(422, false, 'Please upload a PDF, image, AI, EPS or PSD file.');
        }
        $base = preg_replace('/[^A-Za-z0-9._-]+/', '-', pathinfo((string) $file['name'], PATHINFO_FILENAME));
        $attachment = [
            'name' => substr(trim((string) $base, '-.') ?: 'artwork', 0, 80) . '.' . $ext,
            'type' => 'application/octet-stream',
            'data' => (string) file_get_contents($file['tmp_name']),
        ];
    }

    $subject = SITE_NAME . ': quote request' . ($product !== '' ? ' for ' . $product : '') . ' from ' . $name;
    $page = one_line((string) ($_SERVER['HTTP_REFERER'] ?? ''));
    $body = "New quote request from the website.\n\n"
          . "Name:      {$name}\n"
          . "Phone:     {$phone}\n"
          . "WhatsApp:  https://wa.me/" . preg_replace('/\D/', '', $phone) . "\n"
          . "Email:     " . ($email !== '' ? $email : '-') . "\n"
          . "Product:   " . ($product !== '' ? $product : '-') . "\n"
          . "Quantity:  " . ($quantity !== '' ? $quantity : '-') . "\n"
          . "Needed by: " . ($deadline !== '' ? $deadline : '-') . "\n"
          . "Artwork:   " . ($attachment ? $attachment['name'] . ' (attached)' : '-') . "\n"
          . "Page:      {$page}\n\n"
          . "Details:\n" . ($message !== '' ? $message : '-') . "\n";
    $replyTo = $email !== '' ? $email : MAIL_TO;
} else {
    $name    = one_line(field('your-name', 200));
    $email   = one_line(field('your-email', 254));
    $phone   = one_line(field('your-phone', 60) ?: field('tel-418', 60));
    $topic   = one_line(field('your-subject', 200));
    $message = field('your-message', 5000);

    if ($name === '' || !filter_var($email, FILTER_VALIDATE_EMAIL)) {
        respond(422, false, 'One or more fields have an error. Please check and try again.');
    }
    $subject = SITE_NAME . ': ' . ($topic !== '' ? $topic : 'callback request from ' . $name);
    $page = one_line((string) ($_SERVER['HTTP_REFERER'] ?? ''));
    $body = "New message from the website form.\n\n"
          . "Name:    {$name}\n"
          . "Email:   {$email}\n"
          . "Phone:   " . ($phone !== '' ? $phone : '-') . "\n"
          . "Subject: " . ($topic !== '' ? $topic : '-') . "\n"
          . "Page:    {$page}\n\n"
          . "Message:\n" . ($message !== '' ? $message : '-') . "\n";
    $replyTo = $email;
}

$headers = [
    'From: ' . SITE_NAME . ' <' . MAIL_FROM . '>',
    'Reply-To: ' . $replyTo,
    'MIME-Version: 1.0',
    'X-Mailer: Orvalta-Site',
];

if ($attachment) {
    $boundary = 'orv_' . bin2hex(random_bytes(12));
    $headers[] = 'Content-Type: multipart/mixed; boundary="' . $boundary . '"';
    $body = "--{$boundary}\r\n"
          . "Content-Type: text/plain; charset=UTF-8\r\n"
          . "Content-Transfer-Encoding: 8bit\r\n\r\n"
          . $body . "\r\n"
          . "--{$boundary}\r\n"
          . "Content-Type: {$attachment['type']}; name=\"{$attachment['name']}\"\r\n"
          . "Content-Transfer-Encoding: base64\r\n"
          . "Content-Disposition: attachment; filename=\"{$attachment['name']}\"\r\n\r\n"
          . chunk_split(base64_encode($attachment['data'])) . "\r\n"
          . "--{$boundary}--\r\n";
} else {
    $headers[] = 'Content-Type: text/plain; charset=UTF-8';
}

$encodedSubject = '=?UTF-8?B?' . base64_encode(one_line($subject)) . '?=';
$sent = @mail(MAIL_TO, $encodedSubject, $body, implode("\r\n", $headers), '-f' . MAIL_FROM);

if (!$sent) {
    respond(500, false, 'There was an error trying to send your message. Please try again later.');
}

$thanks = [
    'newsletter' => 'Thank you for subscribing!',
    'quote'      => 'Thank you. We have your request and will get back to you with a quote.',
    'contact'    => 'Thank you for your message. We will call you back soon.',
];
respond(200, true, $thanks[$type]);
