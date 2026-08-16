<?php
$SN = isset($_GET['SN']) ? trim($_GET['SN']) : '';

$servername = getenv('DB_HOST') ?: 'mysql';
$username = getenv('DB_USER') ?: 'asset';
$password = getenv('DB_PASS') ?: 'change-me';
$dbname = getenv('DB_NAME') ?: 'asset';

$row = null;
$error = null;

if ($SN !== '') {
    $conn = new mysqli($servername, $username, $password, $dbname);
    if ($conn->connect_error) {
        error_log("DB connect failed: " . $conn->connect_error);
        $error = "服务暂时不可用，请稍后重试";
    } else {
        $conn->set_charset("utf8mb4");
        $stmt = $conn->prepare("SELECT * FROM `device` WHERE `SN` = ?");
        if ($stmt) {
            $stmt->bind_param("s", $SN);
            if ($stmt->execute()) {
                $result = $stmt->get_result();
                if ($result && $result->num_rows > 0) {
                    $row = $result->fetch_assoc();
                }
            }
            $stmt->close();
        }
        $conn->close();
    }
}
?>
<!DOCTYPE html>
<html lang="zh-CN">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>Wxuann QR Service</title>
    <script>
    (function () {
        var saved = null;
        try { saved = localStorage.getItem('qr-theme'); } catch (e) {}
        document.documentElement.setAttribute('data-theme', saved === 'light' ? 'light' : 'dark');
    })();
    function toggleTheme() {
        var cur = document.documentElement.getAttribute('data-theme') === 'light' ? 'dark' : 'light';
        document.documentElement.setAttribute('data-theme', cur);
        try { localStorage.setItem('qr-theme', cur); } catch (e) {}
    }
    </script>
    <style>
        :root {
            --canvas: #010102;
            --surface-1: #0f1011;
            --surface-2: #141516;
            --surface-3: #18191a;
            --ink: #f7f8f8;
            --ink-muted: #d0d6e0;
            --ink-subtle: #8a8f98;
            --ink-tertiary: #62666d;
            --hairline: #23252a;
            --hairline-strong: #34343a;
            --primary: #5e6ad2;
            --primary-hover: #828fff;
            --success: #27a644;
            --danger-text: #ff8a8f;
            --danger-border: rgba(242, 85, 90, 0.35);
            --focus-ring: rgba(94, 106, 210, 0.35);
            --radius-md: 8px;
            --radius-lg: 12px;
            --radius-xl: 16px;
            --font-sans: -apple-system, BlinkMacSystemFont, "Segoe UI", "Inter", "SF Pro Display", "Microsoft YaHei", sans-serif;
            --font-mono: ui-monospace, "SF Mono", "Cascadia Code", Consolas, monospace;
        }
        [data-theme="light"] {
            --canvas: #f5f6f7;
            --surface-1: #ffffff;
            --surface-2: #f0f1f2;
            --surface-3: #e9eaeb;
            --ink: #16171a;
            --ink-muted: #3d3f45;
            --ink-subtle: #6b6f76;
            --ink-tertiary: #9a9ea6;
            --hairline: #e4e5e7;
            --hairline-strong: #d3d5d9;
            --primary: #5e6ad2;
            --primary-hover: #4a56c9;
            --danger-text: #d93a3f;
            --danger-border: rgba(217, 58, 63, 0.3);
            --focus-ring: rgba(94, 106, 210, 0.28);
        }
        * { margin: 0; padding: 0; box-sizing: border-box; }
        body {
            font-family: var(--font-sans);
            background: var(--canvas);
            color: var(--ink);
            line-height: 1.6;
            -webkit-font-smoothing: antialiased;
        }

        .container { max-width: 560px; margin: 0 auto; padding: 20px 16px 48px; }

        .topbar {
            display: flex;
            align-items: center;
            gap: 10px;
            padding: 14px 4px 24px;
        }
        .theme-toggle {
            margin-left: auto;
            display: inline-flex;
            align-items: center;
            justify-content: center;
            width: 34px;
            height: 34px;
            background: var(--surface-1);
            border: 1px solid var(--hairline);
            border-radius: var(--radius-md);
            color: var(--ink-muted);
            cursor: pointer;
            transition: background 0.15s, color 0.15s, border-color 0.15s;
        }
        .theme-toggle:hover { color: var(--ink); border-color: var(--hairline-strong); }
        [data-theme="dark"] .icon-sun { display: none; }
        [data-theme="light"] .icon-moon { display: none; }
        .brand-mark {
            width: 12px;
            height: 12px;
            border-radius: 4px;
            background: var(--primary);
            flex-shrink: 0;
        }
        .brand-name {
            font-size: 15px;
            font-weight: 600;
            letter-spacing: -0.2px;
            color: var(--ink);
        }

        .card {
            background: var(--surface-1);
            border: 1px solid var(--hairline);
            border-radius: var(--radius-xl);
            padding: 24px;
        }

        .device-head {
            display: flex;
            align-items: center;
            justify-content: space-between;
            gap: 12px;
            margin-bottom: 20px;
            flex-wrap: wrap;
        }
        .sn-title {
            font-family: var(--font-mono);
            font-size: 28px;
            font-weight: 600;
            letter-spacing: 0.5px;
            color: var(--ink);
            word-break: break-all;
        }
        .cat-badge {
            display: inline-block;
            padding: 3px 12px;
            background: var(--surface-3);
            border: 1px solid var(--hairline-strong);
            border-radius: 9999px;
            color: var(--ink-muted);
            font-size: 13px;
            font-weight: 600;
            font-family: var(--font-mono);
            white-space: nowrap;
        }

        .field {
            display: flex;
            flex-direction: column;
            padding: 12px 0;
            border-bottom: 1px solid var(--hairline);
        }
        .field:last-child { border-bottom: none; }
        .field .label {
            font-size: 12px;
            letter-spacing: 0.3px;
            text-transform: uppercase;
            color: var(--ink-subtle);
            margin-bottom: 4px;
        }
        .field .value {
            font-size: 15px;
            color: var(--ink-muted);
            word-break: break-word;
            white-space: pre-wrap;
        }
        .field .value.mono { font-family: var(--font-mono); }

        .block {
            margin-top: 16px;
            padding: 14px;
            background: var(--surface-2);
            border: 1px solid var(--hairline);
            border-radius: var(--radius-md);
        }
        .block .label {
            font-size: 12px;
            letter-spacing: 0.3px;
            text-transform: uppercase;
            color: var(--ink-subtle);
            margin-bottom: 6px;
        }
        .block .value {
            font-size: 15px;
            color: var(--ink-muted);
            white-space: pre-wrap;
            word-break: break-word;
        }

        .contact {
            margin-top: 24px;
            text-align: center;
            font-size: 15px;
            color: var(--ink-subtle);
        }
        .contact .phone {
            font-family: var(--font-mono);
            color: var(--primary-hover);
            text-decoration: none;
        }

        .empty-card {
            background: var(--surface-1);
            border: 1px solid var(--hairline);
            border-radius: var(--radius-xl);
            padding: 48px 24px;
            text-align: center;
            color: var(--ink-subtle);
            font-size: 16px;
        }
        .empty-card.error { color: var(--danger-text); border-color: var(--danger-border); }
        .empty-card .sub { margin-top: 8px; font-size: 13px; color: var(--ink-tertiary); }

        .footer {
            margin-top: 32px;
            text-align: center;
            font-size: 12px;
            color: var(--ink-tertiary);
        }
    </style>
</head>
<body>
<div class="container">
    <header class="topbar">
        <span class="brand-mark"></span>
        <span class="brand-name">Wxuann QR Service</span>
        <button class="theme-toggle" onclick="toggleTheme()" aria-label="切换主题" title="切换主题">
            <svg class="icon-moon" viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z"/></svg>
            <svg class="icon-sun" viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.93 4.93l1.41 1.41M17.66 17.66l1.41 1.41M2 12h2M20 12h2M6.34 17.66l-1.41 1.41M19.07 4.93l-1.41 1.41"/></svg>
        </button>
    </header>

    <?php if ($SN === ''): ?>
        <div class="empty-card">
            请携带设备二维码访问
            <div class="sub">通过扫描二维码自动带入 SN 查询</div>
        </div>
    <?php elseif ($error): ?>
        <div class="empty-card error"><?php echo htmlspecialchars($error); ?></div>
    <?php elseif ($row): ?>
        <div class="card">
            <div class="device-head">
                <span class="sn-title"><?php echo htmlspecialchars($row['SN']); ?></span>
                <?php if (!empty($row['TYPE'])): ?>
                    <span class="cat-badge"><?php echo htmlspecialchars($row['TYPE']); ?></span>
                <?php endif; ?>
            </div>

            <?php if (!empty($row['TAG'])): ?>
                <div class="field">
                    <span class="label">TAG</span>
                    <span class="value mono"><?php echo htmlspecialchars($row['TAG']); ?></span>
                </div>
            <?php endif; ?>

            <div class="field">
                <span class="label">DATE</span>
                <span class="value mono"><?php echo !empty($row['TIME']) ? htmlspecialchars($row['TIME']) : 'Unknow'; ?></span>
            </div>

            <?php if (!empty($row['NOTE'])): ?>
                <div class="block">
                    <div class="label">INFO</div>
                    <div class="value"><?php echo htmlspecialchars($row['NOTE']); ?></div>
                </div>
            <?php endif; ?>

            <?php if (!empty($row['N1'])): ?>
                <div class="block">
                    <div class="label">N1</div>
                    <div class="value"><?php echo htmlspecialchars($row['N1']); ?></div>
                </div>
            <?php endif; ?>

            <?php if (!empty($row['N2'])): ?>
                <div class="block">
                    <div class="label">N2</div>
                    <div class="value"><?php echo htmlspecialchars($row['N2']); ?></div>
                </div>
            <?php endif; ?>
        </div>

        <p class="contact">
            如果您捡到这件物品，请联系
            <a class="phone" href="tel:19524720430">19524720430</a>
        </p>
    <?php else: ?>
        <div class="empty-card">
            Not Found
            <div class="sub">未找到该设备的登记信息</div>
        </div>
    <?php endif; ?>

    <div class="footer">Wxuann QR Service</div>
</div>
</body>
</html>
