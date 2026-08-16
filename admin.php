<?php
// 数据库连接配置
define('DB_HOST', getenv('DB_HOST') ?: 'mysql');
define('DB_USER', getenv('DB_USER') ?: 'asset');
define('DB_PASS', getenv('DB_PASS') ?: 'change-me');
define('DB_NAME', getenv('DB_NAME') ?: 'asset');

// 管理后台登录账号，请修改为强密码
define('ADMIN_USER', getenv('ADMIN_USER') ?: 'admin');
define('ADMIN_PASS', getenv('ADMIN_PASS') ?: 'change-me');

session_set_cookie_params([
    'httponly' => true,
    'samesite' => 'Lax',
]);
session_start();

function csrf_token() {
    if (empty($_SESSION['csrf'])) {
        $_SESSION['csrf'] = bin2hex(random_bytes(32));
    }
    return $_SESSION['csrf'];
}

function csrf_check() {
    $token = $_POST['csrf'] ?? '';
    return !empty($_SESSION['csrf']) && hash_equals($_SESSION['csrf'], $token);
}

function ensure_category_table($conn) {
    $conn->query("CREATE TABLE IF NOT EXISTS category (name VARCHAR(50) NOT NULL PRIMARY KEY) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4");
}

function ensure_category_row($conn, $type) {
    $type = trim((string)$type);
    if ($type === '') {
        return;
    }
    $stmt = $conn->prepare("INSERT INTO category (name) VALUES (?) ON DUPLICATE KEY UPDATE name = VALUES(name)");
    if ($stmt) {
        $stmt->bind_param("s", $type);
        $stmt->execute();
        $stmt->close();
    }
}

$loggedIn = !empty($_SESSION['admin_logged_in']);
$message = "";
$messageType = "";

// 登出
if ($_SERVER["REQUEST_METHOD"] == "POST" && ($_POST['action'] ?? '') == "logout") {
    if (csrf_check()) {
        session_destroy();
        header("Location: admin.php");
        exit;
    }
    $message = "CSRF 校验失败，请重试";
    $messageType = "error";
}

// 登录
if (!$loggedIn && $_SERVER["REQUEST_METHOD"] == "POST" && ($_POST['action'] ?? '') == "login") {
    $user = trim($_POST['username'] ?? '');
    $pass = (string)($_POST['password'] ?? '');
    if (hash_equals(ADMIN_USER, $user) && hash_equals(ADMIN_PASS, $pass)) {
        session_regenerate_id(true);
        $_SESSION['admin_logged_in'] = true;
        $_SESSION['csrf'] = bin2hex(random_bytes(32));
        header("Location: admin.php");
        exit;
    }
    $message = "用户名或密码错误";
    $messageType = "error";
}

// 已登录后的数据操作
if ($loggedIn && $_SERVER["REQUEST_METHOD"] == "POST") {
    $action = $_POST['action'] ?? '';
    $redirectTab = trim($_POST['tab'] ?? 'assets');
    if (!in_array($redirectTab, array('assets', 'categories'), true)) {
        $redirectTab = 'assets';
    }

    if (!csrf_check()) {
        $message = "CSRF 校验失败，请重试";
        $messageType = "error";
    } else {
        $conn = new mysqli(DB_HOST, DB_USER, DB_PASS, DB_NAME);
        if ($conn->connect_error) {
            error_log("DB connect failed: " . $conn->connect_error);
            $message = "数据库连接失败";
            $messageType = "error";
        } else {
            $conn->set_charset("utf8mb4");
            ensure_category_table($conn);

            if ($action == "add") {
                $cat   = strtoupper(trim($_POST['cat'] ?? ''));
                $tag   = trim($_POST['TAG'] ?? '');
                $type  = trim($_POST['type'] ?? '');
                $time  = trim($_POST['TIME'] ?? '');
                $note  = trim($_POST['NOTE'] ?? '');
                $n1    = trim($_POST['N1'] ?? '');
                $n2    = trim($_POST['N2'] ?? '');

                if (!preg_match('/^[A-Z]$/', $cat)) {
                    $message = "分类无效，请选择 A-Z 字母";
                    $messageType = "error";
                } elseif (mb_strlen($type) > 50) {
                    $message = "TYPE 长度不能超过 50 个字符";
                    $messageType = "error";
                } elseif ($time !== '' && !preg_match('/^\d{4}-\d{2}$/', $time)) {
                    $message = "TIME 格式应为 YYYY-MM（如 2025-06）";
                    $messageType = "error";
                } else {
                    // 表锁：SN 编号计算 + ID 生成需原子性，防止并发重复
                    $conn->query("LOCK TABLES device WRITE");

                    // 该分类下最大四位编号（SN 格式 W+字母+4位编号+3位字母）
                    $no = 1;
                    $noRes = $conn->query("SELECT MAX(CAST(SUBSTRING(SN, 3, 4) AS UNSIGNED)) AS max_no FROM device WHERE UPPER(SUBSTRING(SN, 2, 1)) = '" . $cat . "' AND CHAR_LENGTH(SN) >= 9 AND SUBSTRING(SN, 1, 1) = 'W'");
                    if ($noRes && $r = $noRes->fetch_assoc()) {
                        $no = intval($r['max_no']) + 1;
                    }

                    if ($no > 9999) {
                        $message = "分类 " . $cat . " 的编号已用完（超过 9999）";
                        $messageType = "error";
                    } else {
                        // 检测 ID 是否自增
                        $autoIncrement = false;
                        $colRes = $conn->query("SHOW COLUMNS FROM device");
                        if ($colRes) {
                            while ($col = $colRes->fetch_assoc()) {
                                if ($col['Field'] == 'ID' && stripos($col['Extra'] ?? '', 'auto_increment') !== false) {
                                    $autoIncrement = true;
                                }
                            }
                        }

                        // 生成 SN：W + 分类 + 4位编号 + 3位随机大写字母（编号唯一，字母纯随机无需去重）
                        $rand = '';
                        $letters = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ';
                        for ($i = 0; $i < 3; $i++) {
                            $rand .= $letters[random_int(0, 25)];
                        }
                        $sn = 'W' . $cat . str_pad($no, 4, '0', STR_PAD_LEFT) . $rand;

                        if ($autoIncrement) {
                            $stmt = $conn->prepare("INSERT INTO device (SN, TAG, TYPE, TIME, NOTE, N1, N2) VALUES (?, ?, ?, ?, ?, ?, ?)");
                            $stmt->bind_param("sssssss", $sn, $tag, $type, $time, $note, $n1, $n2);
                        } else {
                            $newId = 1;
                            $idRes = $conn->query("SELECT MAX(ID) AS max_id FROM device");
                            if ($idRes && $r2 = $idRes->fetch_assoc()) {
                                $newId = intval($r2['max_id']) + 1;
                            }
                            $stmt = $conn->prepare("INSERT INTO device (ID, SN, TAG, TYPE, TIME, NOTE, N1, N2) VALUES (?, ?, ?, ?, ?, ?, ?, ?)");
                            $stmt->bind_param("isssssss", $newId, $sn, $tag, $type, $time, $note, $n1, $n2);
                        }
                        if ($stmt->execute()) {
                            $displayId = $autoIncrement ? $conn->insert_id : $newId;
                            $message = "添加成功 (ID: $displayId, SN: $sn)";
                        } else {
                            error_log("add failed: " . $stmt->error);
                            $message = "添加失败，请稍后重试";
                            $messageType = "error";
                        }
                        $stmt->close();
                    }

                    $conn->query("UNLOCK TABLES");
                    if ($type !== '' && $messageType !== 'error') {
                        ensure_category_row($conn, $type);
                    }
                }
            } elseif ($action == "update") {
                $oldId = intval($_POST['original_id'] ?? 0);
                $sn    = trim($_POST['SN'] ?? '');
                $tag   = trim($_POST['TAG'] ?? '');
                $type  = trim($_POST['type'] ?? '');
                $time  = trim($_POST['TIME'] ?? '');
                $note  = trim($_POST['NOTE'] ?? '');
                $n1    = trim($_POST['N1'] ?? '');
                $n2    = trim($_POST['N2'] ?? '');

                if ($oldId <= 0) {
                    $message = "无效的记录 ID";
                    $messageType = "error";
                } elseif ($sn === '') {
                    $message = "SN 不能为空";
                    $messageType = "error";
                } elseif (mb_strlen($sn) > 15) {
                    $message = "SN 长度不能超过 15 个字符";
                    $messageType = "error";
                } elseif (mb_strlen($type) > 50) {
                    $message = "TYPE 长度不能超过 50 个字符";
                    $messageType = "error";
                } elseif ($time !== '' && !preg_match('/^\d{4}-\d{2}$/', $time)) {
                    $message = "TIME 格式应为 YYYY-MM（如 2025-06）";
                    $messageType = "error";
                } else {
                    $stmt = $conn->prepare("UPDATE device SET SN=?, TAG=?, TYPE=?, TIME=?, NOTE=?, N1=?, N2=? WHERE ID=?");
                    $stmt->bind_param("sssssssi", $sn, $tag, $type, $time, $note, $n1, $n2, $oldId);
                    if ($stmt->execute()) {
                        if ($type !== '') {
                            ensure_category_row($conn, $type);
                        }
                        $message = "修改成功";
                    } else {
                        error_log("update failed: " . $stmt->error);
                        $message = "修改失败，请稍后重试";
                        $messageType = "error";
                    }
                    $stmt->close();
                }
            } elseif ($action == "delete") {
                $id = intval($_POST['ID'] ?? 0);
                if ($id <= 0) {
                    $message = "无效的记录 ID";
                    $messageType = "error";
                } else {
                    $stmt = $conn->prepare("DELETE FROM device WHERE ID=?");
                    $stmt->bind_param("i", $id);
                    if ($stmt->execute()) {
                        $message = "删除成功";
                    } else {
                        error_log("delete failed: " . $stmt->error);
                        $message = "删除失败，请稍后重试";
                        $messageType = "error";
                    }
                    $stmt->close();
                }
            } elseif ($action == "add_type") {
                $newType = trim($_POST['type'] ?? '');
                if ($newType === '') {
                    $message = "类别名称不能为空";
                    $messageType = "error";
                } elseif (mb_strlen($newType) > 50) {
                    $message = "TYPE 长度不能超过 50 个字符";
                    $messageType = "error";
                } else {
                    ensure_category_row($conn, $newType);
                    $message = "类别添加成功";
                }
            } elseif ($action == "rename_type") {
                $oldType = trim($_POST['old_type'] ?? '');
                $newType = trim($_POST['new_type'] ?? '');
                if ($oldType === '' || $newType === '') {
                    $message = "类别名称不能为空";
                    $messageType = "error";
                } elseif (mb_strlen($newType) > 50) {
                    $message = "TYPE 长度不能超过 50 个字符";
                    $messageType = "error";
                } else {
                    $stmt = $conn->prepare("UPDATE device SET TYPE=? WHERE TYPE=?");
                    $stmt->bind_param("ss", $newType, $oldType);
                    if ($stmt->execute()) {
                        $catStmt = $conn->prepare("DELETE FROM category WHERE name=?");
                        if ($catStmt) {
                            $catStmt->bind_param("s", $oldType);
                            $catStmt->execute();
                            $catStmt->close();
                        }
                        ensure_category_row($conn, $newType);
                        $message = "类别修改成功";
                    } else {
                        error_log("rename_type failed: " . $stmt->error);
                        $message = "修改失败，请稍后重试";
                        $messageType = "error";
                    }
                    $stmt->close();
                }
            } elseif ($action == "delete_type") {
                $delType = trim($_POST['type'] ?? '');
                if ($delType === '') {
                    $message = "类别名称不能为空";
                    $messageType = "error";
                } else {
                    $stmt = $conn->prepare("UPDATE device SET TYPE='' WHERE TYPE=?");
                    $stmt->bind_param("s", $delType);
                    if ($stmt->execute()) {
                        $catStmt = $conn->prepare("DELETE FROM category WHERE name=?");
                        if ($catStmt) {
                            $catStmt->bind_param("s", $delType);
                            $catStmt->execute();
                            $catStmt->close();
                        }
                        $message = "类别删除成功";
                    } else {
                        error_log("delete_type failed: " . $stmt->error);
                        $message = "删除失败，请稍后重试";
                        $messageType = "error";
                    }
                    $stmt->close();
                }
            }

            $conn->close();
        }
    }

    header("Location: admin.php?msg=" . urlencode($message) . "&t=" . urlencode($messageType) . "&tab=" . urlencode($redirectTab));
    exit;
}

$msg = $_GET['msg'] ?? '';
$msgType = $_GET['t'] ?? '';
$q = trim($_GET['q'] ?? '');
$columns = array();
$devices = array();
$sort = 'ID';
$dir = 'asc';
$limit = 10;
$page = 1;
$total = 0;
$totalPages = 1;
$cat = '';
$categories = array();
$types = array();
$typeCounts = array();
$isCustomLimit = false;

// 分页链接生成（保留搜索、分类、排序、每页条数）
function page_url($q, $cat, $sort, $dir, $limit, $page) {
    return 'admin.php?q=' . urlencode($q) . '&cat=' . urlencode($cat) . '&sort=' . urlencode($sort) . '&dir=' . urlencode($dir) . '&limit=' . intval($limit) . '&page=' . intval($page);
}

if ($loggedIn) {
    $conn = new mysqli(DB_HOST, DB_USER, DB_PASS, DB_NAME);
    if (!$conn->connect_error) {
        $conn->set_charset("utf8mb4");
        ensure_category_table($conn);
        $colResult = $conn->query("SHOW COLUMNS FROM device");
        if ($colResult) {
            while ($col = $colResult->fetch_assoc()) {
                $columns[] = $col['Field'];
            }
        }
        if (empty($columns)) {
            $columns = array("ID", "SN", "TAG", "TIME", "NOTE", "N1", "N2");
        }

        // 显示列：在 SN 后插入虚拟"分类"列（取 SN 第二位英文字母，仅页面展示）
        $displayColumns = array();
        foreach ($columns as $col) {
            $displayColumns[] = $col;
            if ($col === 'SN') {
                $displayColumns[] = '分类';
            }
        }

        // 排序：列名走白名单，方向只允许 ASC/DESC，防止注入
        $reqSort = isset($_GET['sort']) ? trim($_GET['sort']) : '';
        if (in_array($reqSort, $columns, true)) {
            $sort = $reqSort;
        }
        $reqDir = strtolower(trim($_GET['dir'] ?? ''));
        if ($reqDir === 'desc') {
            $dir = 'desc';
        }

        // 每页条数：10 / 20 / 50 / 自定义数量；0 兼容旧“全部”
        $reqLimit = trim($_GET['limit'] ?? '10');
        $customLimit = isset($_GET['custom_limit']) ? intval($_GET['custom_limit']) : 0;
        if ($reqLimit === 'custom') {
            $limit = $customLimit > 0 ? min($customLimit, 5000) : 10;
        } else {
            $reqLimitInt = intval($reqLimit);
            if ($reqLimitInt === 0) {
                $limit = 0;
            } elseif ($reqLimitInt > 0) {
                $limit = min($reqLimitInt, 5000);
            } else {
                $limit = 10;
            }
        }
        $isCustomLimit = ($limit > 0 && !in_array($limit, array(10, 20, 50), true));

        // 分类筛选：SN 第二位英文字母，仅接受单个字母
        $reqCat = isset($_GET['cat']) ? strtoupper(trim($_GET['cat'])) : '';
        if (preg_match('/^[A-Z]$/', $reqCat)) {
            $cat = $reqCat;
        }

        // 分类选项列表（全表提取 SN 第二位字母去重）
        $catRes = $conn->query("SELECT DISTINCT UPPER(SUBSTRING(SN, 2, 1)) AS c FROM device WHERE SN IS NOT NULL AND CHAR_LENGTH(SN) >= 2 AND SUBSTRING(SN, 2, 1) REGEXP '[A-Za-z]' ORDER BY c");
        if ($catRes) {
            while ($catRow = $catRes->fetch_assoc()) {
                $categories[] = $catRow['c'];
            }
        }

        // TYPE 下拉选项列表 + 类别管理数量（全表提取非空类型去重）
        $typeCounts = array();
        $types = array();
        $typeMap = array();
        $catTypeRes = $conn->query("SELECT name FROM category ORDER BY name");
        if ($catTypeRes) {
            while ($catTypeRow = $catTypeRes->fetch_assoc()) {
                $typeMap[$catTypeRow['name']] = 0;
            }
        }
        $typeRes = $conn->query("SELECT `TYPE`, COUNT(*) AS cnt FROM `device` WHERE `TYPE` IS NOT NULL AND `TYPE` <> '' GROUP BY `TYPE` ORDER BY `TYPE`");
        if ($typeRes) {
            while ($typeRow = $typeRes->fetch_assoc()) {
                $typeMap[$typeRow['TYPE']] = intval($typeRow['cnt']);
            }
        }
        $types = array_keys($typeMap);
        sort($types);
        foreach ($types as $t) {
            $typeCounts[$t] = intval($typeMap[$t]);
        }

        // 搜索 + 分类条件（统计与查询共用）
        $whereParts = array();
        $bindTypes = '';
        $bindVals = array();
        if ($q !== '') {
            $whereParts[] = "(`ID` LIKE ? OR `SN` LIKE ? OR `TAG` LIKE ? OR `TYPE` LIKE ? OR `TIME` LIKE ? OR `NOTE` LIKE ? OR `N1` LIKE ? OR `N2` LIKE ?)";
            $bindTypes .= 'ssssssss';
            $like = '%' . $q . '%';
            $bindVals = array_merge($bindVals, array($like, $like, $like, $like, $like, $like, $like, $like));
        }
        if ($cat !== '') {
            $whereParts[] = "UPPER(SUBSTRING(SN, 2, 1)) = ?";
            $bindTypes .= 's';
            $bindVals[] = $cat;
        }
        $whereSql = count($whereParts) > 0 ? "WHERE " . implode(" AND ", $whereParts) : '';

        // 绑定参数（引用方式，兼容可变参数数量）
        $bindParams = array($bindTypes);
        foreach ($bindVals as $key => $value) {
            $bindParams[] = &$bindVals[$key];
        }

        // 总记录数
        if ($whereSql !== '') {
            $stmt = $conn->prepare("SELECT COUNT(*) AS cnt FROM device " . $whereSql);
            call_user_func_array(array($stmt, 'bind_param'), $bindParams);
            if ($stmt->execute()) {
                $cntRow = $stmt->get_result()->fetch_assoc();
                $total = intval($cntRow['cnt']);
            }
            $stmt->close();
        } else {
            $cntRes = $conn->query("SELECT COUNT(*) AS cnt FROM device");
            if ($cntRes) {
                $cntRow = $cntRes->fetch_assoc();
                $total = intval($cntRow['cnt']);
            }
        }

        // 页码与总页数
        $page = max(1, intval($_GET['page'] ?? 1));
        $totalPages = $limit > 0 ? max(1, intval(ceil($total / $limit))) : 1;
        if ($page > $totalPages) {
            $page = $totalPages;
        }

        $orderSql = "ORDER BY `" . $sort . "` " . strtoupper($dir);
        $limitSql = $limit > 0 ? " LIMIT " . (($page - 1) * $limit) . ", " . $limit : '';

        if ($whereSql !== '') {
            $stmt = $conn->prepare("SELECT * FROM device " . $whereSql . " " . $orderSql . $limitSql);
            call_user_func_array(array($stmt, 'bind_param'), $bindParams);
            if ($stmt->execute()) {
                $result = $stmt->get_result();
                while ($row = $result->fetch_assoc()) {
                    $devices[] = $row;
                }
            }
            $stmt->close();
        } else {
            $result = $conn->query("SELECT * FROM device " . $orderSql . $limitSql);
            if ($result) {
                while ($row = $result->fetch_assoc()) {
                    $devices[] = $row;
                }
            }
        }
        $conn->close();
    }
}
?>
<!DOCTYPE html>
<html>
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>设备管理 - Wxuann QR Service</title>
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
            --primary-focus: #5e69d1;
            --on-primary: #ffffff;
            --success: #27a644;
            --danger: #f2555a;
            --focus-ring: rgba(94, 106, 210, 0.35);
            --success-text: #4ade80;
            --success-bg: rgba(39, 166, 68, 0.12);
            --success-border: rgba(39, 166, 68, 0.35);
            --danger-text: #ff8a8f;
            --danger-bg: rgba(242, 85, 90, 0.12);
            --danger-border: rgba(242, 85, 90, 0.35);
            --category-bg: rgba(94, 106, 210, 0.10);
            --category-bg-hover: rgba(94, 106, 210, 0.15);
            --category-border: rgba(94, 106, 210, 0.22);
            --category-shadow: 0 18px 40px rgba(0, 0, 0, 0.18);
            --radius-xs: 4px;
            --radius-sm: 6px;
            --radius-md: 8px;
            --radius-lg: 12px;
            --radius-pill: 9999px;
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
            --primary-focus: #5e69d1;
            --on-primary: #ffffff;
            --success: #1f9d3a;
            --danger: #d93a3f;
            --focus-ring: rgba(94, 106, 210, 0.28);
            --success-text: #128a32;
            --success-bg: rgba(31, 157, 58, 0.1);
            --success-border: rgba(31, 157, 58, 0.3);
            --danger-text: #d93a3f;
            --danger-bg: rgba(217, 58, 63, 0.08);
            --danger-border: rgba(217, 58, 63, 0.3);
            --category-bg: rgba(94, 106, 210, 0.06);
            --category-bg-hover: rgba(94, 106, 210, 0.10);
            --category-border: rgba(94, 106, 210, 0.18);
            --category-shadow: 0 14px 30px rgba(22, 23, 26, 0.08);
        }
        * { margin: 0; padding: 0; box-sizing: border-box; }
        body {
            font-family: var(--font-sans);
            background: var(--canvas);
            color: var(--ink);
            font-size: 14px;
            line-height: 1.5;
            height: 100vh;
            overflow: hidden;
        }

        .layout { display: block; min-height: 100vh; }

        .sidebar {
            position: fixed;
            top: 0;
            left: 0;
            bottom: 0;
            width: 220px;
            background: var(--surface-1);
            border-right: 1px solid var(--hairline);
            display: flex;
            flex-direction: column;
        }
        .sidebar .logo {
            padding: 20px;
            font-size: 15px;
            font-weight: 600;
            letter-spacing: -0.2px;
            color: var(--ink);
            border-bottom: 1px solid var(--hairline);
            display: flex;
            align-items: center;
            gap: 9px;
        }
        .sidebar .logo::before {
            content: "";
            width: 10px;
            height: 10px;
            border-radius: 3px;
            background: var(--primary);
            flex-shrink: 0;
        }
        .sidebar nav { padding: 10px 0; flex: 1; }
        .tab {
            display: flex;
            align-items: center;
            padding: 10px 16px;
            margin: 2px 8px;
            color: var(--ink-subtle);
            text-decoration: none;
            cursor: pointer;
            border-radius: var(--radius-md);
            font-size: 14px;
            font-weight: 500;
            transition: background 0.15s, color 0.15s;
        }
        .tab:hover { color: var(--ink); background: var(--surface-2); }
        .tab.active { color: var(--ink); background: var(--surface-2); }
        .logout-wrap {
            padding: 14px 20px;
            border-top: 1px solid var(--hairline);
            display: flex;
            flex-direction: column;
            gap: 10px;
        }
        .theme-toggle {
            display: inline-flex;
            align-items: center;
            justify-content: center;
            width: 100%;
            padding: 9px;
            background: transparent;
            border: 1px solid var(--hairline);
            border-radius: var(--radius-md);
            color: var(--ink-subtle);
            cursor: pointer;
            transition: background 0.15s, color 0.15s, border-color 0.15s;
        }
        .theme-toggle:hover { color: var(--ink); background: var(--surface-2); border-color: var(--hairline-strong); }
        [data-theme="dark"] .icon-sun { display: none; }
        [data-theme="light"] .icon-moon { display: none; }
        .btn-logout {
            width: 100%;
            padding: 9px;
            background: transparent;
            color: var(--ink-subtle);
            border: 1px solid var(--hairline);
            border-radius: var(--radius-md);
            font-size: 13px;
            font-family: inherit;
            cursor: pointer;
            transition: background 0.15s, color 0.15s, border-color 0.15s;
        }
        .btn-logout:hover { color: var(--ink); background: var(--surface-2); border-color: var(--hairline-strong); }

        .content {
            margin-left: 220px;
            padding: 16px 20px;
            min-width: 0;
            height: 100vh;
            overflow: hidden;
            display: flex;
            flex-direction: column;
        }

        .tab-panel {
            display: none;
            flex-direction: column;
            flex: 1;
            min-height: 0;
        }
        .tab-panel.active { display: flex; }

        .category-manager {
            flex: 1;
            min-height: 0;
            overflow: auto;
            background: transparent;
            border: none;
            padding: 2px 2px 24px;
        }
        .category-list {
            display: grid;
            grid-template-columns: repeat(auto-fill, minmax(260px, 1fr));
            gap: 18px;
        }
        .category-item {
            display: flex;
            flex-direction: column;
            align-items: stretch;
            gap: 16px;
            padding: 24px;
            background: var(--category-bg);
            border: 1px solid var(--category-border);
            border-radius: var(--radius-lg);
            box-shadow: var(--category-shadow);
            min-height: 190px;
            transition: transform 0.15s, background 0.15s, border-color 0.15s;
        }
        .category-item::before {
            content: '';
            width: 42px;
            height: 4px;
            border-radius: var(--radius-pill);
            background: var(--primary);
        }
        .category-item:hover {
            background: var(--category-bg-hover);
            border-color: var(--primary-hover);
            transform: translateY(-2px);
        }
        .category-item .category-name {
            font-family: var(--font-mono);
            color: var(--ink);
            font-size: 22px;
            font-weight: 600;
            word-break: break-all;
        }
        .category-item .category-count {
            color: var(--ink-subtle);
            font-size: 13px;
        }
        .category-item .category-actions {
            margin-top: auto;
            display: flex;
            gap: 10px;
        }
        .category-item .category-actions form {
            flex: 1;
            display: flex;
        }
        .category-item .category-actions .btn-edit,
        .category-item .category-actions .btn-delete {
            flex: 1;
            padding: 9px 12px;
            text-align: center;
        }
        .category-item .category-actions form .btn-delete {
            width: 100%;
        }
        .category-empty {
            color: var(--ink-subtle);
            text-align: center;
            padding: 80px 40px;
            font-size: 16px;
            background: var(--category-bg);
            border: 1px dashed var(--category-border);
            border-radius: var(--radius-lg);
        }

        .page-header {
            display: flex;
            justify-content: space-between;
            align-items: center;
            margin-bottom: 12px;
        }
        .page-header h2 {
            color: var(--ink);
            font-size: 24px;
            font-weight: 600;
            letter-spacing: -0.5px;
        }
        .page-subtitle {
            margin-top: 6px;
            color: var(--ink-subtle);
            font-size: 13px;
        }

        .btn {
            border: none;
            border-radius: var(--radius-md);
            padding: 9px 16px;
            font-size: 14px;
            font-weight: 500;
            font-family: inherit;
            cursor: pointer;
            display: inline-flex;
            align-items: center;
            justify-content: center;
            gap: 6px;
            text-decoration: none;
            transition: background 0.15s, color 0.15s, border-color 0.15s;
        }
        .btn-primary { background: var(--primary); color: var(--on-primary); }
        .btn-primary:hover { background: var(--primary-hover); }
        .btn-search { background: var(--surface-2); color: var(--ink); border: 1px solid var(--hairline-strong); }
        .btn-search:hover { background: var(--surface-3); }
        .btn-clear { background: transparent; color: var(--ink-subtle); border: 1px solid var(--hairline); }
        .btn-clear:hover { color: var(--ink); border-color: var(--hairline-strong); }
        .btn-cancel { background: var(--surface-2); color: var(--ink-muted); border: 1px solid var(--hairline-strong); }
        .btn-cancel:hover { background: var(--surface-3); color: var(--ink); }
        .btn-edit { background: transparent; color: var(--ink-muted); border: 1px solid var(--hairline-strong); border-radius: var(--radius-md); padding: 5px 10px; font-size: 13px; }
        .btn-edit:hover { color: var(--primary-hover); border-color: var(--primary); }
        .btn-delete { background: transparent; color: var(--danger); border: 1px solid var(--hairline-strong); border-radius: var(--radius-md); padding: 5px 10px; font-size: 13px; }
        .btn-delete:hover { background: var(--danger-bg); border-color: var(--danger); }

        .toolbar {
            display: flex;
            justify-content: space-between;
            align-items: center;
            margin-bottom: 12px;
            gap: 12px;
            flex-wrap: wrap;
        }
        .search-form { display: flex; gap: 8px; flex: 1; max-width: 560px; }
        .search-form input[type="text"] {
            flex: 1;
            padding: 9px 12px;
            background: var(--surface-1);
            border: 1px solid var(--hairline);
            border-radius: var(--radius-md);
            color: var(--ink);
            font-size: 14px;
            font-family: inherit;
            transition: border-color 0.15s, box-shadow 0.15s;
        }
        .search-form input[type="text"]:focus {
            outline: none;
            border-color: var(--primary-focus);
            box-shadow: 0 0 0 2px var(--focus-ring);
        }
        .count { color: var(--ink-subtle); font-size: 13px; white-space: nowrap; }

        .cat-select {
            padding: 6px 8px;
            background: var(--surface-2);
            border: 1px solid var(--hairline-strong);
            border-radius: var(--radius-md);
            color: var(--ink);
            font-size: 13px;
            font-family: inherit;
        }
        .cat-select:focus { outline: none; border-color: var(--primary-focus); }
        .th-cat .cat-select { padding: 4px 6px; font-size: 12px; margin-left: 4px; }
        .cat-filter-form { display: inline-block; vertical-align: middle; }

        .sn-generate { display: flex; align-items: center; gap: 8px; }
        .cat-select-sn {
            padding: 9px 12px;
            background: var(--surface-2);
            border: 1px solid var(--hairline-strong);
            border-radius: var(--radius-md);
            color: var(--ink);
            font-size: 14px;
            font-family: inherit;
            min-width: 64px;
        }
        .cat-select-sn:focus { outline: none; border-color: var(--primary-focus); }
        .type-select-row { display: flex; align-items: center; gap: 8px; }
        .type-select-row select { flex: 1; }
        .type-modal { width: 380px; max-width: 92%; }
        #f-sn-preview {
            flex: 1;
            font-family: var(--font-mono);
            letter-spacing: 0.5px;
        }
        .hint { color: var(--ink-tertiary); font-size: 12px; white-space: nowrap; }

        .category-badge {
            display: inline-block;
            padding: 2px 9px;
            background: var(--surface-3);
            color: var(--ink-muted);
            border: 1px solid var(--hairline-strong);
            border-radius: var(--radius-pill);
            font-weight: 600;
            font-size: 12px;
            font-family: var(--font-mono);
        }

        .msg {
            position: relative;
            overflow: hidden;
            padding: 10px 14px;
            margin-bottom: 12px;
            border-radius: var(--radius-md);
            background: var(--success-bg);
            color: var(--success-text);
            border: 1px solid var(--success-border);
            font-size: 14px;
            transition: opacity 0.2s ease, transform 0.2s ease;
        }
        .msg.error {
            background: var(--danger-bg);
            color: var(--danger-text);
            border-color: var(--danger-border);
        }
        .msg-hide { opacity: 0; transform: translateY(-4px); }
        .msg-progress {
            position: absolute;
            left: 0;
            right: 0;
            bottom: 0;
            height: 3px;
            background: var(--success-bg);
        }
        .msg-progress-bar {
            display: block;
            height: 100%;
            width: 0;
            background: var(--success);
        }
        .msg.error .msg-progress { display: none; }

        .table-wrap {
            flex: 1;
            min-height: 0;
            background: var(--surface-1);
            border: 1px solid var(--hairline);
            border-radius: var(--radius-lg);
            overflow: auto;
        }
        table { width: 100%; border-collapse: collapse; }
        th, td { padding: 8px 12px; text-align: left; border-bottom: 1px solid var(--hairline); font-size: 13.5px; }
        th {
            position: sticky;
            top: 0;
            z-index: 1;
            background: var(--surface-1);
            color: var(--ink-subtle);
            font-weight: 500;
            font-size: 12px;
            letter-spacing: 0.3px;
            text-transform: uppercase;
            white-space: nowrap;
        }
        tr:last-child td { border-bottom: none; }
        tr:hover td { background: var(--surface-2); }
        td { color: var(--ink-muted); word-break: break-word; }
        td.cell {
            max-width: 220px;
            overflow: hidden;
            text-overflow: ellipsis;
            white-space: nowrap;
        }
        td.actions { white-space: nowrap; text-align: center; }
        th a.th-link { color: inherit; text-decoration: none; display: inline-block; }
        th a.th-link:hover { color: var(--primary-hover); }

        .empty { text-align: center; color: var(--ink-tertiary); padding: 40px; font-size: 14px; }

        .pagination {
            display: flex;
            justify-content: space-between;
            align-items: center;
            margin-top: 12px;
            flex-shrink: 0;
            gap: 12px;
            flex-wrap: wrap;
        }
        .pager, .page-size { display: flex; align-items: center; gap: 6px; flex-wrap: wrap; }
        .page-link {
            padding: 6px 12px;
            background: var(--surface-1);
            border: 1px solid var(--hairline-strong);
            border-radius: var(--radius-md);
            color: var(--ink-muted);
            text-decoration: none;
            font-size: 13px;
            transition: background 0.15s, color 0.15s, border-color 0.15s;
        }
        .page-link:hover { background: var(--surface-2); color: var(--ink); }
        .page-link.active { background: var(--primary); border-color: var(--primary); color: var(--on-primary); }
        .page-info { color: var(--ink-subtle); font-size: 13px; }
        .page-size-form { display: flex; align-items: center; gap: 6px; }
        .limit-select {
            padding: 6px 8px;
            background: var(--surface-2);
            border: 1px solid var(--hairline-strong);
            border-radius: var(--radius-md);
            color: var(--ink);
            font-size: 13px;
            font-family: inherit;
        }
        .limit-select:focus { outline: none; border-color: var(--primary-focus); }
        .limit-input {
            width: 76px;
            padding: 6px 8px;
            background: var(--surface-1);
            border: 1px solid var(--hairline-strong);
            border-radius: var(--radius-md);
            color: var(--ink);
            font-size: 13px;
            font-family: inherit;
        }
        .limit-input:focus { outline: none; border-color: var(--primary-focus); }
        #custom-limit-wrap { display: inline-flex; align-items: center; gap: 6px; }

        .modal-overlay {
            display: none;
            position: fixed;
            inset: 0;
            background: rgba(0, 0, 0, 0.6);
            z-index: 1000;
            align-items: center;
            justify-content: center;
            backdrop-filter: blur(2px);
        }
        .modal-overlay.show { display: flex; }
        .modal {
            background: var(--surface-1);
            width: 500px;
            max-width: 92%;
            max-height: 90vh;
            overflow-y: auto;
            border: 1px solid var(--hairline-strong);
            border-radius: var(--radius-lg);
            padding: 24px;
            box-shadow: 0 16px 48px rgba(0, 0, 0, 0.5);
        }
        .modal h3 {
            margin-bottom: 20px;
            color: var(--ink);
            font-size: 18px;
            font-weight: 600;
            letter-spacing: -0.3px;
        }
        .form-group { margin-bottom: 14px; }
        .form-group label { display: block; margin-bottom: 6px; color: var(--ink-subtle); font-weight: 500; font-size: 13px; }
        .form-group input, .form-group textarea {
            width: 100%;
            padding: 9px 12px;
            background: var(--surface-2);
            border: 1px solid var(--hairline-strong);
            border-radius: var(--radius-md);
            color: var(--ink);
            font-size: 14px;
            font-family: inherit;
            transition: border-color 0.15s, box-shadow 0.15s;
        }
        .form-group input:focus, .form-group textarea:focus {
            outline: none;
            border-color: var(--primary-focus);
            box-shadow: 0 0 0 2px var(--focus-ring);
        }
        .form-group input:disabled { color: var(--ink-tertiary); background: var(--surface-1); }
        .form-group textarea { resize: vertical; min-height: 70px; }
        .modal-actions { display: flex; justify-content: flex-end; gap: 10px; margin-top: 20px; }

        .login-wrap { display: flex; align-items: center; justify-content: center; min-height: 100vh; }
        .login-card {
            background: var(--surface-1);
            border: 1px solid var(--hairline);
            width: 360px;
            max-width: 92%;
            border-radius: var(--radius-lg);
            padding: 30px;
            box-shadow: 0 16px 48px rgba(0, 0, 0, 0.5);
        }
        .login-card h1 {
            text-align: center;
            color: var(--ink);
            font-size: 20px;
            font-weight: 600;
            letter-spacing: -0.4px;
            margin-bottom: 24px;
        }

        @media (max-width: 768px) {
            body { height: auto; overflow: auto; }
            .layout { display: flex; flex-direction: column; }
            .sidebar { position: static; width: 100%; border-right: none; border-bottom: 1px solid var(--hairline); }
            .sidebar nav { display: flex; flex: none; }
            .tab { flex: 1; justify-content: center; margin: 2px 4px; }
            .content { margin-left: 0; padding: 12px; height: auto; min-height: 0; overflow: visible; display: block; }
            .table-wrap { flex: none; max-height: 70vh; }
        }</style>
</head>
<body>
<?php if (!$loggedIn): ?>
    <div class="login-wrap">
        <div class="login-card">
            <h1>设备管理后台</h1>
            <?php if ($message): ?>
                <div class="msg error"><?php echo htmlspecialchars($message); ?></div>
            <?php endif; ?>
            <form method="POST" action="">
                <input type="hidden" name="action" value="login">
                <div class="form-group">
                    <label for="username">用户名</label>
                    <input type="text" id="username" name="username" required autocomplete="username">
                </div>
                <div class="form-group">
                    <label for="password">密码</label>
                    <input type="password" id="password" name="password" required autocomplete="current-password">
                </div>
                <button type="submit" class="btn btn-primary" style="width:100%;">登 录</button>
            </form>
        </div>
    </div>
<?php else: ?>
<div class="layout">
    <aside class="sidebar">
        <div class="logo">Wxuann QR Service</div>
        <nav>
            <a class="tab active" data-tab="assets">资产列表</a>
            <a class="tab" data-tab="categories">类别管理</a>
        </nav>
        <div class="logout-wrap">
            <button class="theme-toggle" onclick="toggleTheme()" aria-label="切换主题" title="切换主题">
                <svg class="icon-moon" viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z"/></svg>
                <svg class="icon-sun" viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.93 4.93l1.41 1.41M17.66 17.66l1.41 1.41M2 12h2M20 12h2M6.34 17.66l-1.41 1.41M19.07 4.93l-1.41 1.41"/></svg>
                切换主题
            </button>
            <form method="POST" action="">
                <input type="hidden" name="action" value="logout">
                <input type="hidden" name="csrf" value="<?php echo htmlspecialchars(csrf_token()); ?>">
                <button type="submit" class="btn-logout">退出登录</button>
            </form>
        </div>
    </aside>

    <main class="content">
        <?php if ($msg): ?>
            <div class="msg <?php echo $msgType == 'error' ? 'error' : ''; ?>" id="page-msg">
                <span><?php echo htmlspecialchars($msg); ?></span>
                <?php if ($msgType !== 'error'): ?>
                    <span class="msg-progress"><span class="msg-progress-bar" id="msg-progress-bar"></span></span>
                <?php endif; ?>
            </div>
        <?php endif; ?>

        <div id="tab-assets" class="tab-panel active">
        <div class="page-header">
            <h2>资产列表</h2>
            <button class="btn btn-primary" onclick="openAddModal()">+ 添加资产</button>
        </div>

        <div class="toolbar">
            <form method="GET" action="" class="search-form">
                <input type="text" name="q" value="<?php echo htmlspecialchars($q); ?>" placeholder="搜索 ID / SN / TAG / TYPE / 备注...">
                <input type="hidden" name="cat" value="<?php echo htmlspecialchars($cat); ?>">
                <input type="hidden" name="sort" value="<?php echo htmlspecialchars($sort); ?>">
                <input type="hidden" name="dir" value="<?php echo htmlspecialchars($dir); ?>">
                <input type="hidden" name="limit" value="<?php echo intval($limit); ?>">
                <button type="submit" class="btn btn-search">搜索</button>
                <?php if ($q !== '' || $cat !== ''): ?>
                    <a class="btn btn-clear" href="admin.php">清除</a>
                <?php endif; ?>
            </form>
            <span class="count">共 <?php echo count($devices); ?> 条记录</span>
        </div>

        <div class="table-wrap">
            <table>
                <thead>
                    <tr>
                        <?php foreach ($displayColumns as $col): ?>
                            <?php if ($col === '分类'): ?>
                                <th class="th-cat">
                                    分类
                                    <form method="GET" action="" class="cat-filter-form">
                                        <input type="hidden" name="q" value="<?php echo htmlspecialchars($q); ?>">
                                        <input type="hidden" name="sort" value="<?php echo htmlspecialchars($sort); ?>">
                                        <input type="hidden" name="dir" value="<?php echo htmlspecialchars($dir); ?>">
                                        <input type="hidden" name="limit" value="<?php echo intval($limit); ?>">
                                        <select name="cat" class="cat-select" onchange="this.form.submit()">
                                            <option value="">全部</option>
                                            <?php foreach ($categories as $c): ?>
                                                <option value="<?php echo htmlspecialchars($c); ?>"<?php echo $cat === $c ? ' selected' : ''; ?>><?php echo htmlspecialchars($c); ?></option>
                                            <?php endforeach; ?>
                                        </select>
                                    </form>
                                </th>
                            <?php else: ?>
                                <?php
                                $nextDir = ($sort === $col && $dir === 'asc') ? 'desc' : 'asc';
                                $arrow = ($sort === $col) ? ($dir === 'asc' ? ' ▲' : ' ▼') : '';
                                $link = 'admin.php?q=' . urlencode($q) . '&cat=' . urlencode($cat) . '&sort=' . urlencode($col) . '&dir=' . $nextDir . '&limit=' . $limit;
                                ?>
                                <th><a class="th-link" href="<?php echo htmlspecialchars($link); ?>"><?php echo htmlspecialchars($col); ?><?php echo $arrow; ?></a></th>
                            <?php endif; ?>
                        <?php endforeach; ?>
                        <th>操作</th>
                    </tr>
                </thead>
                <tbody>
                    <?php if (count($devices) > 0): ?>
                        <?php foreach ($devices as $d): ?>
                        <tr>
                            <?php foreach ($displayColumns as $col): ?>
                                <?php if ($col === '分类'): ?>
                                    <?php
                                    $category = (isset($d['SN']) && mb_strlen($d['SN']) >= 2) ? strtoupper(substr($d['SN'], 1, 1)) : '';
                                    ?>
                                    <td class="cell"><span class="category-badge"><?php echo htmlspecialchars($category); ?></span></td>
                                <?php else: ?>
                                    <td class="cell" title="<?php echo htmlspecialchars($d[$col] ?? '', ENT_QUOTES); ?>"><?php echo htmlspecialchars($d[$col] ?? ''); ?></td>
                                <?php endif; ?>
                            <?php endforeach; ?>
                            <td class="actions">
                                <button class="btn-edit" data-row='<?php echo json_encode($d, JSON_HEX_APOS | JSON_HEX_QUOT | JSON_HEX_TAG | JSON_HEX_AMP); ?>' onclick="openEditModal(this)">修改</button>
                                <form method="POST" action="" style="display:inline;" onsubmit="return confirm('确定删除该资产？');">
                                    <input type="hidden" name="action" value="delete">
                                    <input type="hidden" name="ID" value="<?php echo intval($d['ID'] ?? 0); ?>">
                                    <input type="hidden" name="csrf" value="<?php echo htmlspecialchars(csrf_token()); ?>">
                                    <button type="submit" class="btn-delete">删除</button>
                                </form>
                            </td>
                        </tr>
                        <?php endforeach; ?>
                    <?php else: ?>
                        <tr><td colspan="<?php echo count($displayColumns) + 1; ?>" class="empty"><?php echo ($q !== '' || $cat !== '') ? '未找到匹配的记录' : '暂无数据，点击右上角"添加资产"录入'; ?></td></tr>
                    <?php endif; ?>
                </tbody>
            </table>
        </div>

        <div class="pagination">
            <div class="pager">
                <?php if ($page > 1): ?>
                    <a class="page-link" href="<?php echo htmlspecialchars(page_url($q, $cat, $sort, $dir, $limit, 1)); ?>">首页</a>
                    <a class="page-link" href="<?php echo htmlspecialchars(page_url($q, $cat, $sort, $dir, $limit, $page - 1)); ?>">上一页</a>
                <?php endif; ?>
                <?php if ($totalPages > 1): ?>
                    <span class="page-info">第 <?php echo $page; ?> / <?php echo $totalPages; ?> 页</span>
                <?php endif; ?>
                <?php if ($page < $totalPages): ?>
                    <a class="page-link" href="<?php echo htmlspecialchars(page_url($q, $cat, $sort, $dir, $limit, $page + 1)); ?>">下一页</a>
                    <a class="page-link" href="<?php echo htmlspecialchars(page_url($q, $cat, $sort, $dir, $limit, $totalPages)); ?>">末页</a>
                <?php endif; ?>
            </div>
            <div class="page-size">
                <span class="page-info">每页</span>
                <form method="GET" action="" class="page-size-form">
                    <input type="hidden" name="q" value="<?php echo htmlspecialchars($q); ?>">
                    <input type="hidden" name="cat" value="<?php echo htmlspecialchars($cat); ?>">
                    <input type="hidden" name="sort" value="<?php echo htmlspecialchars($sort); ?>">
                    <input type="hidden" name="dir" value="<?php echo htmlspecialchars($dir); ?>">
                    <select name="limit" class="limit-select" onchange="limitSelectChanged(this)">
                        <option value="10"<?php echo $limit === 10 ? ' selected' : ''; ?>>10</option>
                        <option value="20"<?php echo $limit === 20 ? ' selected' : ''; ?>>20</option>
                        <option value="50"<?php echo $limit === 50 ? ' selected' : ''; ?>>50</option>
                        <?php if ($limit === 0): ?>
                            <option value="0" selected>全部</option>
                        <?php endif; ?>
                        <option value="custom"<?php echo $isCustomLimit ? ' selected' : ''; ?>>自定义</option>
                    </select>
                    <span id="custom-limit-wrap" style="<?php echo $isCustomLimit ? '' : 'display:none;'; ?>">
                        <input type="number" id="custom-limit" name="custom_limit" class="limit-input" min="1" max="5000" value="<?php echo $isCustomLimit ? intval($limit) : ''; ?>" placeholder="数量">
                        <button type="submit" class="page-link">确定</button>
                    </span>
                </form>
            </div>
        </div>
        </div>

        <div id="tab-categories" class="tab-panel">
            <div class="page-header">
                <div>
                    <h2>类别管理</h2>
                    <p class="page-subtitle">按类别整理资产，支持先创建空类别</p>
                </div>
                <button type="button" class="btn btn-primary" onclick="openTypeModal('category')">+ 添加类别</button>
            </div>
            <div class="category-manager">
                <?php if (count($types) > 0): ?>
                    <div class="category-list">
                        <?php foreach ($types as $t): ?>
                            <div class="category-item">
                                <span class="category-name"><?php echo htmlspecialchars($t); ?></span>
                                <span class="category-count"><?php echo intval($typeCounts[$t] ?? 0); ?> 条资产</span>
                                <div class="category-actions">
                                    <button type="button" class="btn-edit" data-type="<?php echo htmlspecialchars($t); ?>" onclick="renameCategory(this)">重命名</button>
                                    <form method="POST" action="" onsubmit="return confirm('确定删除该类别？相关资产将变为没有类别。');">
                                        <input type="hidden" name="action" value="delete_type">
                                        <input type="hidden" name="type" value="<?php echo htmlspecialchars($t); ?>">
                                        <input type="hidden" name="tab" value="categories">
                                        <input type="hidden" name="csrf" value="<?php echo htmlspecialchars(csrf_token()); ?>">
                                        <button type="submit" class="btn-delete">删除</button>
                                    </form>
                                </div>
                            </div>
                        <?php endforeach; ?>
                    </div>
                <?php else: ?>
                    <div class="category-empty">暂无类别，点击右上角“添加类别”创建</div>
                <?php endif; ?>
            </div>
        </div>
    </main>
</div>

<div class="modal-overlay" id="modal">
    <div class="modal">
        <h3 id="modal-title">添加资产</h3>
        <form method="POST" action="">
            <input type="hidden" name="action" id="form-action" value="add">
            <input type="hidden" name="original_id" id="original-id" value="">
            <input type="hidden" name="csrf" value="<?php echo htmlspecialchars(csrf_token()); ?>">
            <div class="form-group">
                <label>ID</label>
                <input type="text" id="f-id" disabled placeholder="添加时自动生成">
            </div>
            <div class="form-group" id="sn-generate-wrap">
                <label>SN (序列号)</label>
                <div class="sn-generate">
                    <select id="f-cat" name="cat" class="cat-select-sn" onchange="previewSN()">
                        <?php for ($i = 65; $i <= 90; $i++): ?>
                            <option value="<?php echo chr($i); ?>"><?php echo chr($i); ?></option>
                        <?php endfor; ?>
                    </select>
                    <input type="text" id="f-sn-preview" disabled placeholder="自动生成">
                    <span class="hint">自动生成，无需填写</span>
                </div>
            </div>
            <div class="form-group" id="sn-input-wrap" style="display:none;">
                <label for="f-sn">SN (序列号) *</label>
                <input type="text" id="f-sn" name="SN" maxlength="15">
            </div>
            <div class="form-group">
                <label for="f-tag">TAG (标签)</label>
                <textarea id="f-tag" name="TAG"></textarea>
            </div>
            <div class="form-group">
                <label for="f-type">TYPE (类别)</label>
                <div class="type-select-row">
                    <select id="f-type" name="type" class="cat-select-sn" onchange="onTypeSelectChange(this)">
                        <option value="">没有类别</option>
                        <?php foreach ($types as $t): ?>
                            <option value="<?php echo htmlspecialchars($t); ?>"><?php echo htmlspecialchars($t); ?></option>
                        <?php endforeach; ?>
                        <option value="__create__">创建新类别...</option>
                    </select>
                </div>
            </div>
            <div class="form-group">
                <label for="f-time">TIME (年月)</label>
                <input type="month" id="f-time" name="TIME">
            </div>
            <div class="form-group">
                <label for="f-note">NOTE (备注信息)</label>
                <textarea id="f-note" name="NOTE"></textarea>
            </div>
            <div class="form-group">
                <label for="f-n1">N1 (信息1)</label>
                <textarea id="f-n1" name="N1"></textarea>
            </div>
            <div class="form-group">
                <label for="f-n2">N2 (信息2)</label>
                <textarea id="f-n2" name="N2"></textarea>
            </div>
            <div class="modal-actions">
                <button type="button" class="btn btn-cancel" onclick="closeModal()">取消</button>
                <button type="submit" class="btn btn-primary">保存</button>
            </div>
        </form>
    </div>
</div>

<div class="modal-overlay" id="type-modal">
    <div class="modal type-modal">
        <h3 id="type-modal-title">创建新类别</h3>
        <div class="form-group">
            <label for="new-type-name">类别名称</label>
            <input type="text" id="new-type-name" maxlength="50" placeholder="请输入类别名称">
        </div>
        <div class="modal-actions">
            <button type="button" class="btn btn-cancel" onclick="closeTypeModal()">取消</button>
            <button type="button" class="btn btn-primary" onclick="confirmCreateType()">创建</button>
        </div>
    </div>
</div>

<script>
function limitSelectChanged(sel) {
    var custom = document.getElementById('custom-limit-wrap');
    if (sel.value === 'custom') {
        custom.style.display = 'inline-flex';
    } else {
        custom.style.display = 'none';
        sel.form.submit();
    }
}
var typeSelectPrevious = '';
var typeModalMode = 'asset';
function onTypeSelectChange(sel) {
    if (sel.value === '__create__') {
        sel.value = typeSelectPrevious || '';
        openTypeModal('asset');
    } else {
        typeSelectPrevious = sel.value;
    }
}
function openTypeModal(mode) {
    typeModalMode = mode || 'asset';
    var title = document.getElementById('type-modal-title');
    if (title) {
        title.textContent = typeModalMode === 'category' ? '添加类别' : '创建新类别';
    }
    document.getElementById('new-type-name').value = '';
    document.getElementById('type-modal').classList.add('show');
    setTimeout(function () {
        document.getElementById('new-type-name').focus();
    }, 50);
}
function closeTypeModal() {
    document.getElementById('type-modal').classList.remove('show');
}
function confirmCreateType() {
    var input = document.getElementById('new-type-name');
    var value = input.value.trim();
    if (!value) {
        input.focus();
        return;
    }
    if (typeModalMode === 'category') {
        var form = document.createElement('form');
        form.method = 'POST';
        form.action = '';
        var fields = {
            action: 'add_type',
            type: value,
            tab: 'categories',
            csrf: document.querySelector('input[name="csrf"]').value
        };
        Object.keys(fields).forEach(function (name) {
            var field = document.createElement('input');
            field.type = 'hidden';
            field.name = name;
            field.value = fields[name];
            form.appendChild(field);
        });
        document.body.appendChild(form);
        form.submit();
        return;
    }
    var sel = document.getElementById('f-type');
    var createOption = sel.querySelector('option[value="__create__"]');
    var existing = Array.from(sel.options).find(function (option) {
        return option.value === value;
    });
    if (!existing) {
        var option = document.createElement('option');
        option.value = value;
        option.textContent = value;
        sel.insertBefore(option, createOption);
    }
    sel.value = value;
    typeSelectPrevious = value;
    input.value = '';
    closeTypeModal();
}
function renameCategory(btn) {
    var oldType = btn.getAttribute('data-type') || '';
    var newType = prompt('请输入新的类别名称', oldType);
    if (newType === null) {
        return;
    }
    newType = newType.trim();
    if (!newType || newType === oldType) {
        return;
    }
    var form = document.createElement('form');
    form.method = 'POST';
    form.action = '';
    var fields = {
        action: 'rename_type',
        old_type: oldType,
        new_type: newType,
        tab: 'categories',
        csrf: document.querySelector('input[name="csrf"]').value
    };
    Object.keys(fields).forEach(function (name) {
        var input = document.createElement('input');
        input.type = 'hidden';
        input.name = name;
        input.value = fields[name];
        form.appendChild(input);
    });
    document.body.appendChild(form);
    form.submit();
}
function activateTabFromUrl() {
    var tab = new URLSearchParams(window.location.search).get('tab');
    if (tab === 'categories') {
        var catTab = document.querySelector('.tab[data-tab="categories"]');
        if (catTab) {
            catTab.click();
        }
    }
}
function autoCloseMessage() {
    var msg = document.getElementById('page-msg');
    if (!msg || msg.classList.contains('error')) {
        return;
    }
    var bar = document.getElementById('msg-progress-bar');
    var duration = 3000;
    var startTime = null;
    function step(timestamp) {
        if (!startTime) {
            startTime = timestamp;
        }
        var progress = Math.min(1, (timestamp - startTime) / duration);
        if (bar) {
            bar.style.width = (progress * 100) + '%';
        }
        if (progress < 1) {
            requestAnimationFrame(step);
        } else {
            msg.classList.add('msg-hide');
            setTimeout(function () {
                if (msg.parentNode) {
                    msg.parentNode.removeChild(msg);
                }
            }, 200);
        }
    }
    requestAnimationFrame(step);
}
var autoFitFirstPageTimer = null;
function autoFitFirstPage() {
    if (autoFitFirstPageTimer) {
        clearTimeout(autoFitFirstPageTimer);
    }
    autoFitFirstPageTimer = setTimeout(runAutoFitFirstPage, 0);
}
function runAutoFitFirstPage() {
    var assetsPanel = document.getElementById('tab-assets');
    if (!assetsPanel || !assetsPanel.classList.contains('active')) {
        return;
    }
    var params = new URLSearchParams(window.location.search);
    if ((parseInt(params.get('page') || '1', 10) || 1) !== 1) {
        return;
    }
    var wrap = document.querySelector('.table-wrap');
    var header = document.querySelector('.table-wrap thead');
    var sampleRow = document.querySelector('.table-wrap tbody tr');
    if (!wrap || !header || !sampleRow) {
        return;
    }
    var headerHeight = header.getBoundingClientRect().height;
    var rowHeight = sampleRow.getBoundingClientRect().height;
    if (rowHeight <= 0 || wrap.clientHeight <= 0) {
        return;
    }
    var fit = Math.max(1, Math.floor((wrap.clientHeight - headerHeight) / rowHeight));
    var currentLimit = parseInt(params.get('limit') || '10', 10);
    if (currentLimit === fit) {
        return;
    }
    params.set('limit', String(fit));
    params.set('page', '1');
    window.location.replace('admin.php?' + params.toString());
}
function previewSN() {
    var cat = document.getElementById('f-cat').value || 'A';
    var letters = '';
    var chars = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ';
    for (var i = 0; i < 3; i++) {
        letters += chars.charAt(Math.floor(Math.random() * 26));
    }
    document.getElementById('f-sn-preview').value = 'W' + cat + '0000' + letters;
}
function openModal() {
    document.getElementById('modal').classList.add('show');
}
function closeModal() {
    document.getElementById('modal').classList.remove('show');
}
function openAddModal() {
    document.getElementById('form-action').value = 'add';
    document.getElementById('original-id').value = '';
    document.getElementById('f-id').value = '';
    document.getElementById('sn-generate-wrap').style.display = '';
    document.getElementById('sn-input-wrap').style.display = 'none';
    document.getElementById('f-sn').removeAttribute('required');
    document.getElementById('f-sn').value = '';
    document.getElementById('f-cat').value = 'A';
    previewSN();
    document.getElementById('f-tag').value = '';
    document.getElementById('f-type').value = '';
    typeSelectPrevious = '';
    document.getElementById('f-time').value = new Date().toISOString().slice(0, 7);
    document.getElementById('f-note').value = '';
    document.getElementById('f-n1').value = '';
    document.getElementById('f-n2').value = '';
    document.getElementById('modal-title').textContent = '添加资产';
    openModal();
}
function openEditModal(btn) {
    var row = JSON.parse(btn.getAttribute('data-row'));
    document.getElementById('form-action').value = 'update';
    document.getElementById('original-id').value = row.ID || '';
    document.getElementById('f-id').value = row.ID || '';
    document.getElementById('sn-generate-wrap').style.display = 'none';
    document.getElementById('sn-input-wrap').style.display = '';
    document.getElementById('f-sn').setAttribute('required', 'required');
    document.getElementById('f-sn').value = row.SN || '';
    document.getElementById('f-tag').value = row.TAG || '';
    var typeSelect = document.getElementById('f-type');
    var typeValue = row.TYPE || '';
    var typeCreateOption = typeSelect.querySelector('option[value="__create__"]');
    var existingType = Array.from(typeSelect.options).find(function (option) {
        return option.value === typeValue;
    });
    if (typeValue && !existingType) {
        var typeOption = document.createElement('option');
        typeOption.value = typeValue;
        typeOption.textContent = typeValue;
        typeSelect.insertBefore(typeOption, typeCreateOption);
    }
    typeSelect.value = typeValue;
    typeSelectPrevious = typeValue;
    document.getElementById('f-time').value = row.TIME || '';
    document.getElementById('f-note').value = row.NOTE || '';
    document.getElementById('f-n1').value = row.N1 || '';
    document.getElementById('f-n2').value = row.N2 || '';
    document.getElementById('modal-title').textContent = '修改资产 (ID: ' + (row.ID || '') + ')';
    openModal();
}
document.getElementById('modal').addEventListener('click', function (e) {
    if (e.target === this) {
        closeModal();
    }
});
document.getElementById('type-modal').addEventListener('click', function (e) {
    if (e.target === this) {
        closeTypeModal();
    }
});
document.querySelectorAll('.tab').forEach(function (t) {
    t.addEventListener('click', function () {
        document.querySelectorAll('.tab').forEach(function (x) {
            x.classList.remove('active');
        });
        t.classList.add('active');
        var tab = t.getAttribute('data-tab') || 'assets';
        document.querySelectorAll('.tab-panel').forEach(function (panel) {
            panel.classList.remove('active');
        });
        var activePanel = document.getElementById('tab-' + tab);
        if (activePanel) {
            activePanel.classList.add('active');
        }
        if (tab === 'assets') {
            autoFitFirstPage();
        }
    });
});
activateTabFromUrl();
autoCloseMessage();
autoFitFirstPage();
window.addEventListener('pageshow', autoFitFirstPage);
window.addEventListener('popstate', autoFitFirstPage);
</script>
<?php endif; ?>
</body>
</html>
