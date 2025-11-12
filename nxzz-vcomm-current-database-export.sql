-- ==========================================
-- NXZZ-VComm Database Export
-- Export dari database production yang sedang berjalan
-- Tanggal Export: 21 Juli 2025
-- ==========================================

-- Drop existing tables if they exist
DROP TABLE IF EXISTS admin_logs CASCADE;
DROP TABLE IF EXISTS call_history CASCADE;
DROP TABLE IF EXISTS conversation_members CASCADE;
DROP TABLE IF EXISTS conversations CASCADE;
DROP TABLE IF EXISTS deleted_messages_per_user CASCADE;
DROP TABLE IF EXISTS lapsit_categories CASCADE;
DROP TABLE IF EXISTS lapsit_reports CASCADE;
DROP TABLE IF EXISTS lapsit_subcategories CASCADE;
DROP TABLE IF EXISTS messages CASCADE;
DROP TABLE IF EXISTS military_branches CASCADE;
DROP TABLE IF EXISTS military_ranks CASCADE;
DROP TABLE IF EXISTS military_units CASCADE;
DROP TABLE IF EXISTS sessions CASCADE;
DROP TABLE IF EXISTS system_config CASCADE;
DROP TABLE IF EXISTS users CASCADE;

-- Create Tables with Exact Structure

-- Users table
CREATE TABLE users (
    id SERIAL PRIMARY KEY,
    callsign VARCHAR(50) UNIQUE NOT NULL,
    nrp VARCHAR(50) UNIQUE NOT NULL,
    full_name VARCHAR(255) NOT NULL,
    rank VARCHAR(100),
    branch VARCHAR(100),
    password VARCHAR(255) NOT NULL,
    profile_image_url TEXT,
    status VARCHAR(20) DEFAULT 'offline',
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    role VARCHAR(20) DEFAULT 'user'
);

-- Conversations table
CREATE TABLE conversations (
    id SERIAL PRIMARY KEY,
    name VARCHAR(255),
    description TEXT,
    is_group BOOLEAN DEFAULT false,
    classification VARCHAR(50) DEFAULT 'UNCLASSIFIED',
    created_by_id INTEGER REFERENCES users(id),
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    last_message TEXT,
    last_message_time TIMESTAMP
);

-- Conversation members table
CREATE TABLE conversation_members (
    id SERIAL PRIMARY KEY,
    conversation_id INTEGER REFERENCES conversations(id) ON DELETE CASCADE,
    user_id INTEGER REFERENCES users(id) ON DELETE CASCADE,
    joined_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    role VARCHAR(20) DEFAULT 'member',
    is_hidden BOOLEAN DEFAULT false,
    UNIQUE(conversation_id, user_id)
);

-- Messages table
CREATE TABLE messages (
    id SERIAL PRIMARY KEY,
    content TEXT NOT NULL,
    sender_id INTEGER REFERENCES users(id),
    conversation_id INTEGER REFERENCES conversations(id) ON DELETE CASCADE,
    classification VARCHAR(50) DEFAULT 'UNCLASSIFIED',
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    has_attachment BOOLEAN DEFAULT false,
    attachment_type VARCHAR(50),
    attachment_url TEXT,
    attachment_name VARCHAR(255),
    attachment_size INTEGER,
    reply_to_id INTEGER REFERENCES messages(id),
    forwarded_from_id INTEGER REFERENCES messages(id),
    is_deleted BOOLEAN DEFAULT false,
    is_read BOOLEAN DEFAULT false
);

-- Call history table
CREATE TABLE call_history (
    id SERIAL PRIMARY KEY,
    call_id VARCHAR(255) UNIQUE NOT NULL,
    call_type VARCHAR(50) NOT NULL,
    initiator_id INTEGER REFERENCES users(id),
    conversation_id INTEGER REFERENCES conversations(id),
    participants TEXT[],
    status VARCHAR(50),
    start_time TIMESTAMP,
    end_time TIMESTAMP,
    duration INTEGER,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- System config table
CREATE TABLE system_config (
    id SERIAL PRIMARY KEY,
    config_key VARCHAR(255) UNIQUE NOT NULL,
    config_value TEXT,
    config_description TEXT,
    config_type VARCHAR(50) DEFAULT 'string',
    category VARCHAR(100) DEFAULT 'general',
    is_editable BOOLEAN DEFAULT true,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- Military ranks table
CREATE TABLE military_ranks (
    id SERIAL PRIMARY KEY,
    rank_code VARCHAR(20) UNIQUE NOT NULL,
    rank_name VARCHAR(100) NOT NULL,
    branch VARCHAR(100),
    level INTEGER,
    is_officer BOOLEAN DEFAULT false,
    is_active BOOLEAN DEFAULT true,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- Military branches table
CREATE TABLE military_branches (
    id SERIAL PRIMARY KEY,
    branch_code VARCHAR(10) UNIQUE NOT NULL,
    branch_name VARCHAR(100) NOT NULL,
    branch_full_name VARCHAR(255),
    description TEXT,
    is_active BOOLEAN DEFAULT true,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- Military units table (optional, for future use)
CREATE TABLE military_units (
    id SERIAL PRIMARY KEY,
    unit_code VARCHAR(50) UNIQUE NOT NULL,
    unit_name VARCHAR(255) NOT NULL,
    branch_id INTEGER REFERENCES military_branches(id),
    unit_type VARCHAR(100),
    location VARCHAR(255),
    commander_nrp VARCHAR(50),
    is_active BOOLEAN DEFAULT true,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- Lapsit categories table
CREATE TABLE lapsit_categories (
    id SERIAL PRIMARY KEY,
    name VARCHAR(255) NOT NULL,
    description TEXT,
    icon VARCHAR(50),
    color VARCHAR(20),
    order_index INTEGER DEFAULT 0,
    is_active BOOLEAN DEFAULT true,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- Lapsit subcategories table
CREATE TABLE lapsit_subcategories (
    id SERIAL PRIMARY KEY,
    category_id INTEGER REFERENCES lapsit_categories(id) ON DELETE CASCADE,
    name VARCHAR(255) NOT NULL,
    description TEXT,
    order_index INTEGER DEFAULT 0,
    is_active BOOLEAN DEFAULT true,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- Lapsit reports table
CREATE TABLE lapsit_reports (
    id SERIAL PRIMARY KEY,
    category_id INTEGER REFERENCES lapsit_categories(id),
    sub_category_id INTEGER REFERENCES lapsit_subcategories(id),
    title VARCHAR(255) NOT NULL,
    content TEXT NOT NULL,
    reported_by_id INTEGER REFERENCES users(id),
    status VARCHAR(50) DEFAULT 'pending',
    classification VARCHAR(50) DEFAULT 'UNCLASSIFIED',
    priority VARCHAR(50) DEFAULT 'normal',
    location VARCHAR(255),
    attachment_url TEXT,
    attachment_name VARCHAR(255),
    attachment_size INTEGER,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- Deleted messages per user table
CREATE TABLE deleted_messages_per_user (
    id SERIAL PRIMARY KEY,
    message_id INTEGER REFERENCES messages(id) ON DELETE CASCADE,
    user_id INTEGER REFERENCES users(id) ON DELETE CASCADE,
    deleted_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    UNIQUE(message_id, user_id)
);

-- Admin logs table
CREATE TABLE admin_logs (
    id SERIAL PRIMARY KEY,
    admin_id VARCHAR(50) NOT NULL,
    action VARCHAR(100) NOT NULL,
    target_table VARCHAR(100),
    target_id VARCHAR(50),
    old_data JSONB,
    new_data JSONB,
    ip_address VARCHAR(45),
    user_agent TEXT,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- Sessions table (untuk express-session)
CREATE TABLE sessions (
    sid VARCHAR PRIMARY KEY,
    sess JSON NOT NULL,
    expire TIMESTAMP NOT NULL
);

-- Create Indexes for Performance
CREATE INDEX idx_users_callsign ON users(callsign);
CREATE INDEX idx_users_status ON users(status);
CREATE INDEX idx_users_role ON users(role);
CREATE INDEX idx_conversations_created_by ON conversations(created_by_id);
CREATE INDEX idx_conversation_members_conversation ON conversation_members(conversation_id);
CREATE INDEX idx_conversation_members_user ON conversation_members(user_id);
CREATE INDEX idx_messages_conversation ON messages(conversation_id);
CREATE INDEX idx_messages_sender ON messages(sender_id);
CREATE INDEX idx_messages_created_at ON messages(created_at);
CREATE INDEX idx_call_history_initiator ON call_history(initiator_id);
CREATE INDEX idx_call_history_conversation ON call_history(conversation_id);
CREATE INDEX idx_lapsit_reports_reporter ON lapsit_reports(reported_by_id);
CREATE INDEX idx_lapsit_reports_category ON lapsit_reports(category_id);
CREATE INDEX idx_admin_logs_admin ON admin_logs(admin_id);

-- Insert Current Data

-- Insert users
INSERT INTO users (id, callsign, nrp, full_name, rank, branch, password, profile_image_url, status, created_at, updated_at, role) VALUES
(1, 'test123', '123456', 'Test User', 'PVT', 'ARMY', '$2b$10$hCxIkbXlrveXN.uaif0K/ug4cQA0GLNPS51kFeQB66OJm.1UndIYG', NULL, 'offline', '2025-05-19 12:33:17.256111', '2025-07-14 05:54:59.409', 'user'),
(2, 'eko', '12345', 'eko a', 'SPC', 'AIR FORCE', '$2b$10$xhltPSrkyhzWDHXMsaXroOG56vSYM7H8ePPyIeVhbDXW/d5m1ev.m', NULL, 'offline', '2025-05-19 12:36:57.468814', '2025-07-21 13:08:36.538', 'admin'),
(3, 'aji', '123123', 'aji a', 'SPC', 'MARINES', '$2b$10$o1pbduPFWBFceJ8nLq2RPeT21FD5WFW2s/.O71BBqrOokh4Czy5pG', NULL, 'online', '2025-05-19 13:47:35.745', '2025-07-21 06:44:21.054', 'user'),
(4, 'dino', '222222', 'dino a', 'SGM', 'CYBER', '$2b$10$W/1XkdBRRFGMFWq9192Ciu.mUVRNyMmIv8lhqic8tffdospgvSQcC', NULL, 'online', '2025-05-20 05:02:47.923', '2025-07-16 12:08:14.222', 'user'),
(5, 'hari', '12312311', 'hari', 'PFC', 'NAVY', '$2b$10$MTp2LEsVvPJPIIM.CO5Loer5tvE89bi5FRWrBcOXyW9kvXMs/sMyq', NULL, 'offline', '2025-05-22 12:01:21.562', '2025-07-14 11:19:07.705', 'user'),
(6, 'BravoBravo', '112233445566', 'Bravo', 'CPT', 'ARMY', '$2b$10$9D9iexFXNT9GqKs9TZ4JBe02bbG/WpKcgBHEn5R564Hkf1s1C2wBe', NULL, 'online', '2025-06-02 15:26:44.27', '2025-07-21 13:11:56.673', 'user'),
(8, 'superadmin', 'SA001', 'Super Administrator', 'Staff Ahli', 'TNI', '$2b$10$9aExnalSbnhRw0ubRvsR0.pGwH1zO6xSFFWDqMXZGDp09EtSf3Wbe', NULL, 'online', '2025-07-14 04:26:14.910742', '2025-07-21 13:09:34.01', 'super_admin');

-- Insert military branches
INSERT INTO military_branches (id, branch_code, branch_name, branch_full_name, description, is_active, created_at, updated_at) VALUES
(7, 'AD', 'TNI AD', 'Tentara Nasional Indonesia Angkatan Darat', 'Angkatan Darat', true, '2025-07-14 05:03:12.652206', '2025-07-14 05:03:12.652206'),
(9, 'AL', 'TNI AL', 'Tentara Nasional Indonesia Angkatan Laut', 'Angkatan Laut', true, '2025-07-14 05:05:10.711091', '2025-07-14 05:05:10.711091'),
(10, 'AU', 'TNI AU', 'Tentara Nasional Indonesia Angkatan Udara', 'Angkatan Udara', true, '2025-07-14 05:05:48.689093', '2025-07-14 05:05:48.689093');

-- Insert military ranks
INSERT INTO military_ranks (id, rank_code, rank_name, branch, level, is_officer, is_active, created_at, updated_at) VALUES
(4, 'LETDA', 'Letnan Dua', 'TNI AD', 8, true, true, '2025-07-14 05:03:19.126548', '2025-07-14 05:03:19.126548'),
(5, 'SERDA', 'Serda', 'TNI AD', 5, false, true, '2025-07-14 05:08:56.773637', '2025-07-14 05:08:56.773637'),
(6, 'KAPTLAUT', 'Kapten Laut', 'TNI AL', 12, true, true, '2025-07-14 05:08:57.163433', '2025-07-14 05:08:57.163433');

-- Insert system configuration
INSERT INTO system_config (id, config_key, config_value, config_description, config_type, category, is_editable, created_at, updated_at) VALUES
(1, 'menu_chat_enabled', 'true', 'Enable/disable Chat menu in navigation', 'boolean', 'menu', true, '2025-07-14 04:12:44.236968', '2025-07-14 04:53:13.964'),
(2, 'menu_calls_enabled', 'true', 'Enable/disable Calls menu in navigation', 'boolean', 'menu', true, '2025-07-14 04:12:44.236968', '2025-07-14 05:01:30.321'),
(3, 'menu_personnel_enabled', 'true', 'Enable/disable Personnel menu in navigation', 'boolean', 'menu', true, '2025-07-14 04:12:44.236968', '2025-07-14 04:52:50.97'),
(4, 'menu_settings_enabled', 'true', 'Enable/disable Settings menu in navigation', 'boolean', 'menu', true, '2025-07-14 04:12:44.236968', '2025-07-14 04:12:44.236968'),
(5, 'menu_lapsit_enabled', 'true', 'Enable/disable Lapsit (Situation Report) menu in navigation', 'boolean', 'menu', true, '2025-07-14 04:12:44.236968', '2025-07-21 13:17:22.129'),
(6, 'app_name', 'NXZZ-VComm', 'Application name displayed in header', 'string', 'general', true, '2025-07-14 04:12:44.236968', '2025-07-14 04:12:44.236968'),
(7, 'max_file_size_mb', 'false', 'Maximum file upload size in MB', 'number', 'feature', true, '2025-07-14 04:12:44.236968', '2025-07-14 04:47:11.01'),
(8, 'cms_lapsit_management_enabled', 'false', 'Enable/disable Lapsit management tab in CMS dashboard', 'boolean', 'cms', true, '2025-07-14 06:07:14.706799', '2025-07-14 12:28:43.917');

-- Insert conversations (sample active conversations)
INSERT INTO conversations (id, name, description, is_group, classification, created_by_id, created_at, updated_at, last_message, last_message_time) VALUES
(28, 'Direct Chat 2-3', NULL, false, NULL, 1, '2025-05-20 05:47:56.505', '2025-07-10 13:40:16.355124', 'Chcfh', '2025-07-10 13:40:16.355124'),
(29, 'Direct Chat 3-4', NULL, false, NULL, 1, '2025-05-20 05:48:33.938', '2025-07-14 12:19:41.460171', '[Diteruskan] [File: 17524954493515849994024769941976.jpg] [image]', '2025-07-14 12:19:41.460171'),
(30, 'Direct Chat 2-4', NULL, false, NULL, 1, '2025-05-20 09:29:31.226', '2025-07-14 12:19:08.392576', 'Yt', '2025-07-14 12:19:08.392576'),
(38, 'Ampera Grup', NULL, true, 'UNCLASSIFIED', 1, '2025-06-05 08:27:53.22', '2025-07-10 14:07:42.488691', '[Diteruskan] [Diteruskan] [File: 17521563531216073247134206960683.jpg] [image]', '2025-07-10 14:07:42.488691'),
(47, 'Direct Chat 2-3', NULL, false, NULL, 1, '2025-07-14 01:14:24.541', '2025-07-14 12:19:20.267038', '[Diteruskan] [Pesan ini telah dihapus]', '2025-07-14 12:19:20.267038');

-- Insert conversation members (active memberships only)
INSERT INTO conversation_members (id, conversation_id, user_id, joined_at, role, is_hidden) VALUES
(52, 29, 3, '2025-05-20 05:48:34.027', 'member', false),
(53, 29, 4, '2025-05-20 05:48:34.11', 'member', false),
(54, 30, 4, '2025-05-20 09:29:31.344', 'member', false),
(55, 30, 2, '2025-05-20 09:29:31.432', 'member', false),
(72, 38, 2, '2025-06-05 08:27:53.324', 'admin', false),
(74, 38, 4, '2025-06-05 08:27:53.508', 'member', false),
(76, 38, 3, '2025-06-05 08:36:11.849', 'member', false),
(98, 47, 2, '2025-07-14 01:14:24.638', 'member', false),
(99, 47, 3, '2025-07-14 01:14:24.728', 'member', false);

-- Insert sample messages (recent 20 messages)
INSERT INTO messages (id, content, sender_id, conversation_id, classification, created_at, updated_at, has_attachment, attachment_type, attachment_url, attachment_name, attachment_size, reply_to_id, forwarded_from_id, is_deleted, is_read) VALUES
(402, '[Diteruskan] [File: 17524954493515849994024769941976.jpg]', 4, 29, 'UNCLASSIFIED', '2025-07-14 12:19:41.399', '2025-07-14 12:19:41.399', true, 'image', '/uploads/abe3d623-e208-4f11-8352-eb8a6065dc8f.jpg', '17524954493515849994024769941976.jpg', 316391, NULL, 398, false, true),
(401, '[Diteruskan] [Pesan ini telah dihapus]', 2, 47, 'UNCLASSIFIED', '2025-07-14 12:19:20.208', '2025-07-14 12:19:20.208', false, NULL, NULL, NULL, NULL, NULL, 397, false, true),
(400, 'Yt', 2, 30, 'UNCLASSIFIED', '2025-07-14 12:19:08.332', '2025-07-14 12:19:08.332', false, NULL, NULL, NULL, NULL, 397, NULL, false, true),
(399, 'Ini gambar apa?', 4, 30, 'UNCLASSIFIED', '2025-07-14 12:18:18.145', '2025-07-14 12:18:18.146', false, NULL, NULL, NULL, NULL, 398, NULL, false, true),
(398, '[File: 17524954493515849994024769941976.jpg]', 2, 30, 'UNCLASSIFIED', '2025-07-14 12:17:46.531', '2025-07-14 12:17:46.531', true, 'image', '/uploads/abe3d623-e208-4f11-8352-eb8a6065dc8f.jpg', '17524954493515849994024769941976.jpg', 316391, NULL, NULL, false, true),
(396, 'Yes', 2, 30, 'UNCLASSIFIED', '2025-07-14 12:16:14.566', '2025-07-14 12:16:14.566', false, NULL, NULL, NULL, NULL, NULL, NULL, false, true),
(395, 'Haloo', 4, 30, 'UNCLASSIFIED', '2025-07-14 12:16:01.783', '2025-07-14 12:16:01.783', false, NULL, NULL, NULL, NULL, NULL, NULL, false, true),
(390, '[File: 17524946178075992101403863043355.jpg]', 4, 30, 'UNCLASSIFIED', '2025-07-14 12:04:04.578', '2025-07-14 12:04:04.578', true, 'image', '/uploads/affc026e-9d18-4597-be12-0a7c05cb90fd.jpg', '17524946178075992101403863043355.jpg', 212818, NULL, NULL, false, true),
(389, 'Test', 2, 30, 'UNCLASSIFIED', '2025-07-14 12:02:53.663', '2025-07-14 12:02:53.663', false, NULL, NULL, NULL, NULL, NULL, NULL, false, true),
(388, '[File: 20250714_190219.mp4]', 2, 30, 'UNCLASSIFIED', '2025-07-14 12:02:46.351', '2025-07-14 12:02:46.351', true, 'video', '/uploads/compressed_82acbc45-883b-42ac-bf35-b0f5d0051d6d.mp4', '20250714_190219.mp4', 114951, NULL, NULL, false, true);

-- Insert sample call history (recent 10 calls)
INSERT INTO call_history (id, call_id, call_type, initiator_id, conversation_id, participants, status, start_time, end_time, duration, created_at) VALUES
(302, 'group_call_1752667345779_38_3', 'group_audio', 3, 38, '{2,3,4}', 'ended', '2025-07-16 12:03:31.132', '2025-07-16 12:04:17.472', NULL, '2025-07-16 12:03:31.15904'),
(301, 'group_call_1752667308186_38_3', 'group_audio', 3, 38, '{3,4,2}', 'ended', '2025-07-16 12:02:53.613', '2025-07-16 12:03:13.978', NULL, '2025-07-16 12:02:53.627595'),
(293, 'group_call_1752662707673_38_2', 'group_video', 2, 38, '{2,3,4}', 'ended', '2025-07-16 10:45:08.272', '2025-07-16 10:45:53.023', NULL, '2025-07-16 10:45:08.280862'),
(292, 'group_call_1752662577766_38_2', 'group_video', 2, 38, '{2,3,4}', 'ended', '2025-07-16 10:42:58.375', '2025-07-16 10:43:28.379', NULL, '2025-07-16 10:42:58.384381'),
(291, 'group_call_1752662293932_38_3', 'group_video', 3, 38, '{3,2,4}', 'ended', '2025-07-16 10:39:19.256', '2025-07-16 10:40:28.326', NULL, '2025-07-16 10:39:19.265374');

-- Insert default lapsit categories
INSERT INTO lapsit_categories (id, name, description, icon, color, order_index, is_active) VALUES
(1, 'Keamanan', 'Laporan terkait keamanan dan ketertiban', 'Shield', 'red', 1, true),
(2, 'Operasional', 'Laporan kegiatan operasional', 'Activity', 'blue', 2, true),
(3, 'Logistik', 'Laporan logistik dan perlengkapan', 'Package', 'green', 3, true),
(4, 'Personel', 'Laporan terkait personel', 'Users', 'purple', 4, true),
(5, 'Komunikasi', 'Laporan sistem komunikasi', 'Radio', 'orange', 5, true);

-- Insert sample lapsit subcategories
INSERT INTO lapsit_subcategories (id, category_id, name, description, order_index) VALUES
(1, 1, 'Patroli Rutin', 'Laporan patroli harian rutin', 1),
(2, 1, 'Insiden Keamanan', 'Laporan insiden keamanan', 2),
(3, 2, 'Latihan Rutin', 'Laporan latihan operasional rutin', 1),
(4, 2, 'Operasi Lapangan', 'Laporan operasi di lapangan', 2),
(5, 3, 'Inventaris', 'Laporan inventaris barang', 1),
(6, 4, 'Absensi', 'Laporan absensi personel', 1),
(7, 5, 'Gangguan Komunikasi', 'Laporan gangguan sistem komunikasi', 1);

-- Insert sample lapsit report (if exists)
INSERT INTO lapsit_reports (id, category_id, sub_category_id, title, content, reported_by_id, status, classification, priority, location, created_at) VALUES
(10, 1, 1, 'Patroli Sore Hari', 'Patroli sore berjalan normal, tidak ada kejadian khusus.', 2, 'pending', 'UNCLASSIFIED', 'normal', 'Area Alpha', '2025-07-10 14:08:27.347');

-- Reset sequences to match current data
SELECT setval('users_id_seq', (SELECT MAX(id) FROM users));
SELECT setval('conversations_id_seq', (SELECT MAX(id) FROM conversations));
SELECT setval('conversation_members_id_seq', (SELECT MAX(id) FROM conversation_members));
SELECT setval('messages_id_seq', (SELECT MAX(id) FROM messages));
SELECT setval('call_history_id_seq', (SELECT MAX(id) FROM call_history));
SELECT setval('system_config_id_seq', (SELECT MAX(id) FROM system_config));
SELECT setval('military_ranks_id_seq', (SELECT MAX(id) FROM military_ranks));
SELECT setval('military_branches_id_seq', (SELECT MAX(id) FROM military_branches));
SELECT setval('lapsit_categories_id_seq', (SELECT MAX(id) FROM lapsit_categories));
SELECT setval('lapsit_subcategories_id_seq', (SELECT MAX(id) FROM lapsit_subcategories));
SELECT setval('lapsit_reports_id_seq', (SELECT MAX(id) FROM lapsit_reports));

COMMIT;

-- Verification queries
SELECT 'Database Export Summary' as info;
SELECT 'Users: ' || COUNT(*) as summary FROM users;
SELECT 'Conversations: ' || COUNT(*) as summary FROM conversations;
SELECT 'Messages: ' || COUNT(*) as summary FROM messages;
SELECT 'Call History: ' || COUNT(*) as summary FROM call_history;
SELECT 'System Config: ' || COUNT(*) as summary FROM system_config;
SELECT 'Military Ranks: ' || COUNT(*) as summary FROM military_ranks;
SELECT 'Military Branches: ' || COUNT(*) as summary FROM military_branches;

-- Login credentials for reference:
-- Super Admin: callsign='superadmin', password='admin123!!'
-- Admin: callsign='eko', password='test123'
-- Regular users: password='test123' for all test users