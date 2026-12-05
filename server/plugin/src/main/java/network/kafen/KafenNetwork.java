package network.kafen;

import org.bukkit.*;
import org.bukkit.configuration.ConfigurationSection;
import org.bukkit.block.Block;
import org.bukkit.block.BlockState;
import org.bukkit.block.Chest;
import org.bukkit.command.*;
import org.bukkit.entity.Player;
import org.bukkit.event.*;
import org.bukkit.event.block.BlockBreakEvent;
import org.bukkit.event.inventory.*;
import org.bukkit.event.player.*;
import org.bukkit.inventory.*;
import org.bukkit.inventory.meta.ItemMeta;
import org.bukkit.plugin.java.JavaPlugin;
import org.bukkit.scheduler.BukkitTask;
import java.util.*;
import java.util.concurrent.ConcurrentHashMap;

public final class KafenNetwork extends JavaPlugin implements Listener, CommandExecutor {
    private final Map<String, Match> matches = new HashMap<>();
    private final Map<UUID, String> playerArena = new HashMap<>();
    private final Map<UUID, String> playerTeam = new HashMap<>();
    private final Map<UUID, String> spectatorArena = new HashMap<>();
    private static final String MENU_TITLE = ChatColor.DARK_PURPLE + "KAFEN NETWORK";
    private final Random random = new Random();
    private final Map<UUID, String> rankPrefixCache = new ConcurrentHashMap<>();
    private final Map<String, BukkitTask> generatorTasks = new HashMap<>();
    private final Map<String, ArenaSnapshot> arenaSnapshots = new HashMap<>();
    private static final String SHOP_TITLE = ChatColor.DARK_PURPLE + "KAFEN BedWars — магазин";
    private static final String UPGRADE_TITLE = ChatColor.DARK_PURPLE + "KAFEN BedWars — улучшения";

    @Override public void onEnable() {
        saveDefaultConfig();
        Objects.requireNonNull(getCommand("kafen")).setExecutor(this);
        getServer().getPluginManager().registerEvents(this, this);
        getLogger().info("KAFEN NETWORK enabled. Configure lobby and arenas with /kafen help");
    }

    @Override public void onDisable() {
        for (BukkitTask task : generatorTasks.values()) task.cancel();
        generatorTasks.clear();
        for (Match match : new ArrayList<>(matches.values())) finish(match, null, "Сервер перезапускается.");
    }

    private ItemStack item(Material material, String name, String... lore) {
        ItemStack stack = new ItemStack(material);
        ItemMeta meta = stack.getItemMeta();
        meta.setDisplayName(ChatColor.LIGHT_PURPLE + name);
        List<String> lines = new ArrayList<>();
        for (String line : lore) lines.add(ChatColor.GRAY + line);
        meta.setLore(lines); stack.setItemMeta(meta); return stack;
    }

    private void giveLobbyItems(Player player) {
        player.getInventory().clear();
        player.getInventory().setItem(4, item(Material.COMPASS, "Выбор режима", "Нажми, чтобы открыть меню"));
        player.getInventory().setItem(8, item(Material.NETHER_STAR, "Главное лобби", "Вернуться на спавн"));
    }

    private void openMenu(Player player) {
        Inventory inv = Bukkit.createInventory(null, 27, MENU_TITLE);
        inv.setItem(11, item(Material.RED_BED, "BedWars", "Командная игра", "Арены: " + arenaCount("bedwars"), "Нажми, чтобы выбрать арену"));
        inv.setItem(15, item(Material.CHEST, "SkyWars", "Каждый сам за себя", "Арены: " + arenaCount("skywars"), "Нажми, чтобы выбрать арену"));
        inv.setItem(22, item(Material.NETHER_STAR, "Лобби", "Вернуться в главное лобби"));
        player.openInventory(inv);
    }

    private int arenaCount(String mode) {
        if (!getConfig().isConfigurationSection("arenas")) return 0;
        int count = 0;
        for (String key : getConfig().getConfigurationSection("arenas").getKeys(false))
            if (mode.equalsIgnoreCase(getConfig().getString("arenas." + key + ".mode"))) count++;
        return count;
    }

    private Location readLocation(String path) {
        String worldName = getConfig().getString(path + ".world");
        World world = worldName == null ? null : Bukkit.getWorld(worldName);
        if (world == null) return null;
        return new Location(world, getConfig().getDouble(path + ".x"), getConfig().getDouble(path + ".y"),
                getConfig().getDouble(path + ".z"), (float)getConfig().getDouble(path + ".yaw"),
                (float)getConfig().getDouble(path + ".pitch"));
    }

    private void saveLocation(String path, Location loc) {
        getConfig().set(path + ".world", loc.getWorld().getName());
        getConfig().set(path + ".x", loc.getX()); getConfig().set(path + ".y", loc.getY());
        getConfig().set(path + ".z", loc.getZ()); getConfig().set(path + ".yaw", loc.getYaw());
        getConfig().set(path + ".pitch", loc.getPitch()); saveConfig();
    }

    private void sendLobby(Player player) {
        String watching = spectatorArena.remove(player.getUniqueId());
        if (watching != null && matches.containsKey(watching)) matches.get(watching).spectators.remove(player.getUniqueId());
        Location lobby = readLocation("lobby");
        if (lobby != null) player.teleport(lobby);
        giveLobbyItems(player);
        player.setGameMode(GameMode.ADVENTURE);
        player.sendMessage(ChatColor.LIGHT_PURPLE + "KAFEN NETWORK " + ChatColor.GRAY + "» Добро пожаловать!");
    }

    private String rankOf(Player player) {
        return getConfig().getString("donations.players." + player.getUniqueId(), "none").toLowerCase(Locale.ROOT);
    }
    private String rankPrefix(Player player) {
        String rank = rankOf(player);
        return ChatColor.translateAlternateColorCodes('&', getConfig().getString("donations.ranks." + rank + ".prefix", ""));
    }
    private void refreshRankDisplay(Player player) {
        String prefix = rankPrefix(player);
        rankPrefixCache.put(player.getUniqueId(), prefix);
        player.setPlayerListName(prefix + player.getName());
    }
    private void showDonationInfo(CommandSender sender) {
        sender.sendMessage(ChatColor.LIGHT_PURPLE + "KAFEN NETWORK — привилегии");
        sender.sendMessage(ChatColor.GRAY + "VIP: " + ChatColor.GREEN + "цветной префикс и приветствие");
        sender.sendMessage(ChatColor.GRAY + "PREMIUM: " + ChatColor.AQUA + "расширенный префикс и приветствие");
        sender.sendMessage(ChatColor.GRAY + "ELITE: " + ChatColor.GOLD + "особый префикс и приветствие");
        sender.sendMessage(ChatColor.DARK_GRAY + "Все привилегии косметические и не дают преимущества в матчах.");
        sender.sendMessage(ChatColor.GRAY + "Покупка на сайте пока не подключена. Выдача — администратором.");
    }
    @EventHandler public void onJoin(PlayerJoinEvent event) {
        Player player = event.getPlayer();
        refreshRankDisplay(player);
        String prefix = rankPrefix(player);
        if (!prefix.isEmpty()) event.setJoinMessage(prefix + ChatColor.YELLOW + player.getName() + " присоединился к серверу");
        sendLobby(player);
    }
    @EventHandler public void onChat(AsyncPlayerChatEvent event) {
        String prefix = rankPrefixCache.getOrDefault(event.getPlayer().getUniqueId(), "");
        if (!prefix.isEmpty()) event.setFormat(prefix + ChatColor.RESET + "%1$s: %2$s");
    }
    @EventHandler public void onQuit(PlayerQuitEvent event) {
        rankPrefixCache.remove(event.getPlayer().getUniqueId());
        if (playerArena.containsKey(event.getPlayer().getUniqueId())) eliminate(event.getPlayer(), "вышел с сервера.");
        String watching = spectatorArena.remove(event.getPlayer().getUniqueId());
        if (watching != null && matches.containsKey(watching)) matches.get(watching).spectators.remove(event.getPlayer().getUniqueId());
    }
    @EventHandler public void onDrop(PlayerDropItemEvent event) {
        if (!playerArena.containsKey(event.getPlayer().getUniqueId()) || spectatorArena.containsKey(event.getPlayer().getUniqueId())) event.setCancelled(true);
    }
    @EventHandler public void onLobbyDamage(org.bukkit.event.entity.EntityDamageEvent event) {
        if (event.getEntity() instanceof Player p && (!playerArena.containsKey(p.getUniqueId()) || spectatorArena.containsKey(p.getUniqueId()))) event.setCancelled(true);
    }
    @EventHandler public void onInteract(PlayerInteractEvent event) {
        if (event.getItem() == null || !event.getItem().hasItemMeta()) return;
        String name = ChatColor.stripColor(event.getItem().getItemMeta().getDisplayName());
        if ("Выбор режима".equals(name)) { event.setCancelled(true); openMenu(event.getPlayer()); }
        if ("Главное лобби".equals(name)) { event.setCancelled(true); sendLobby(event.getPlayer()); }
    }
    @EventHandler public void onMenu(InventoryClickEvent event) {
        if (SHOP_TITLE.equals(event.getView().getTitle())) { handleShopClick(event); return; }
        if (UPGRADE_TITLE.equals(event.getView().getTitle())) { handleUpgradeClick(event); return; }
        if (!MENU_TITLE.equals(event.getView().getTitle())) return;
        event.setCancelled(true);
        if (!(event.getWhoClicked() instanceof Player player) || event.getCurrentItem() == null) return;
        Material type = event.getCurrentItem().getType();
        if (type == Material.NETHER_STAR) { player.closeInventory(); sendLobby(player); return; }
        String mode = type == Material.RED_BED ? "bedwars" : type == Material.CHEST ? "skywars" : null;
        if (mode == null) return;
        List<String> available = new ArrayList<>();
        if (getConfig().isConfigurationSection("arenas")) for (String id : getConfig().getConfigurationSection("arenas").getKeys(false))
            if (mode.equalsIgnoreCase(getConfig().getString("arenas." + id + ".mode"))) available.add(id);
        if (available.isEmpty()) { player.sendMessage(ChatColor.RED + "Пока нет настроенных арен этого режима."); return; }
        player.closeInventory();
        String selected = available.stream()
            .filter(id -> { Match m = matches.get(id); return m == null || !m.running; })
            .min(Comparator.comparingInt(id -> { Match m = matches.get(id); return m == null ? 0 : m.players.size(); }))
            .orElse(null);
        if (selected == null) { player.sendMessage(ChatColor.RED + "Сейчас все арены этого режима заняты."); return; }
        joinArena(player, selected);
    }

    private void showLeaderboard(Player viewer, String metric) {
        String field = switch (metric.toLowerCase(Locale.ROOT)) {
            case "wins" -> "wins";
            case "games" -> "games";
            default -> "kills";
        };
        ConfigurationSection section = getConfig().getConfigurationSection("stats.players");
        viewer.sendMessage(ChatColor.LIGHT_PURPLE + "KAFEN — ТОП " + field.toUpperCase(Locale.ROOT));
        if (section == null || section.getKeys(false).isEmpty()) {
            viewer.sendMessage(ChatColor.GRAY + "Статистика пока не накоплена.");
            return;
        }
        List<Map.Entry<String, Integer>> rows = new ArrayList<>();
        for (String uuid : section.getKeys(false))
            rows.add(Map.entry(uuid, section.getInt(uuid + "." + field)));
        rows.sort((a, b) -> Integer.compare(b.getValue(), a.getValue()));
        int place = 1;
        for (Map.Entry<String, Integer> row : rows) {
            if (place > 10) break;
            OfflinePlayer player = Bukkit.getOfflinePlayer(UUID.fromString(row.getKey()));
            String name = player.getName() == null ? "Неизвестный игрок" : player.getName();
            viewer.sendMessage(ChatColor.GRAY + "#" + place++ + " " + ChatColor.WHITE + name + ChatColor.DARK_GRAY + " — " + ChatColor.LIGHT_PURPLE + row.getValue());
        }
    }

    private boolean admin(CommandSender sender) {
        if (sender.hasPermission("kafen.admin")) return true;
        sender.sendMessage(ChatColor.RED + "Недостаточно прав."); return false;
    }

    @Override public boolean onCommand(CommandSender sender, Command command, String label, String[] args) {
        if (args.length == 0 || args[0].equalsIgnoreCase("help")) {
            sender.sendMessage(ChatColor.LIGHT_PURPLE + "KAFEN NETWORK — команды:");
            sender.sendMessage("/kafen menu | /kafen lobby | /kafen join <арена>");
            sender.sendMessage("/kafen setlobby");
            sender.sendMessage("/kafen arena create <bedwars|skywars> <имя>");
            sender.sendMessage("/kafen arena setspawn <имя> <команда|номер>");
            sender.sendMessage("/kafen arena setbed <имя> <команда>");
            sender.sendMessage("/kafen arena setchest <имя> (смотри на сундук)");
            sender.sendMessage("/kafen arena setspectator <имя> — точка зрителей");
            sender.sendMessage("/kafen arena pos1|pos2 <имя> — границы для сброса карты");
            sender.sendMessage("/kafen start <имя> (тестовый старт, минимум 2 игрока)");
            sender.sendMessage("/kafen donate — список привилегий");
            sender.sendMessage("/kafen top [kills|wins|games] — таблица лидеров");
            sender.sendMessage("/kafen spectate <арена> — стать зрителем матча");
            sender.sendMessage("/kafen shop — магазин BedWars | /kafen upgrade — улучшения команды");
            sender.sendMessage("/kafen rank [set <ник> <vip|premium|elite|none>]");
            return true;
        }
        if (!(sender instanceof Player p)) { sender.sendMessage("Эту команду может выполнить игрок."); return true; }
        switch (args[0].toLowerCase(Locale.ROOT)) {
            case "menu" -> openMenu(p);
            case "donate" -> showDonationInfo(p);
            case "rank" -> {
                if (args.length == 1) {
                    String rank = rankOf(p);
                    p.sendMessage("Твоя привилегия: " + (rank.equals("none") ? "обычный игрок" : rank.toUpperCase(Locale.ROOT)));
                } else if (args.length >= 4 && args[1].equalsIgnoreCase("set") && admin(p)) {
                    String targetName = args[2], rank = args[3].toLowerCase(Locale.ROOT);
                    if (!Set.of("none", "vip", "premium", "elite").contains(rank)) {
                        p.sendMessage("Доступные ранги: vip, premium, elite, none"); break;
                    }
                    OfflinePlayer target = Bukkit.getOfflinePlayer(targetName);
                    if (!target.hasPlayedBefore() && !target.isOnline()) {
                        p.sendMessage("Игрок не найден: он должен хотя бы раз зайти на сервер."); break;
                    }
                    getConfig().set("donations.players." + target.getUniqueId(), rank.equals("none") ? null : rank);
                    saveConfig();
                    Player online = target.getPlayer();
                    if (online != null) {
                        refreshRankDisplay(online);
                        online.sendMessage(ChatColor.LIGHT_PURPLE + "Твоя привилегия обновлена: " + rank.toUpperCase(Locale.ROOT));
                    }
                    p.sendMessage("Ранг " + rank.toUpperCase(Locale.ROOT) + " выдан игроку " + targetName + ".");
                } else p.sendMessage("/kafen rank | /kafen rank set <ник> <vip|premium|elite|none>");
            }
            case "top" -> showLeaderboard(p, args.length > 1 ? args[1] : "kills");
            case "shop" -> openShop(p);
            case "upgrade" -> openUpgrades(p);
            case "spectate" -> { if (args.length >= 2) spectate(p, args[1]); else p.sendMessage("/kafen spectate <арена>"); }
            case "lobby" -> { if (playerArena.containsKey(p.getUniqueId())) eliminate(p, "покинул матч."); else sendLobby(p); }
            case "setlobby" -> { if (admin(p)) { saveLocation("lobby", p.getLocation()); p.sendMessage("Лобби сохранено."); } }
            case "join" -> { if (args.length >= 2) joinArena(p, args[1]); else p.sendMessage("/kafen join <арена>"); }
            case "start" -> { if (admin(p) && args.length >= 2) beginCountdown(args[1]); }
            case "arena" -> configureArena(p, args);
            default -> p.sendMessage("/kafen help");
        }
        return true;
    }

    private void configureArena(Player p, String[] a) {
        if (!admin(p)) return;
        if (a.length < 3) { p.sendMessage("/kafen arena create <bedwars|skywars> <имя> | setspawn <имя> <team/номер> | setbed <имя> <team> | setchest <имя>"); return; }
        String action = a[1].toLowerCase(Locale.ROOT);
        if (action.equals("create")) {
            if (a.length < 4 || !(a[2].equalsIgnoreCase("bedwars") || a[2].equalsIgnoreCase("skywars"))) { p.sendMessage("Укажи bedwars или skywars."); return; }
            String id = a[3].toLowerCase(Locale.ROOT);
            getConfig().set("arenas." + id + ".mode", a[2].toLowerCase(Locale.ROOT));
            getConfig().set("arenas." + id + ".enabled", true); saveConfig();
            p.sendMessage("Создана арена " + id + ". Настрой точки появления."); return;
        }
        String id = a[2].toLowerCase(Locale.ROOT), base = "arenas." + id;
        if (!getConfig().contains(base + ".mode")) { p.sendMessage("Арена не найдена."); return; }
        if (action.equals("setspawn")) {
            if (a.length < 4) return;
            saveLocation(base + ".spawns." + a[3].toLowerCase(Locale.ROOT), p.getLocation());
            p.sendMessage("Точка появления сохранена: " + a[3]); return;
        }
        if (action.equals("setbed")) {
            if (a.length < 4) return;
            Block target = p.getTargetBlockExact(6);
            if (target == null || !target.getType().name().endsWith("_BED")) { p.sendMessage("Посмотри на кровать с расстояния до 6 блоков."); return; }
            saveBlock(base + ".beds." + a[3].toLowerCase(Locale.ROOT), target.getLocation());
            p.sendMessage("Кровать команды " + a[3] + " сохранена."); return;
        }
        if (action.equals("pos1") || action.equals("pos2")) {
            saveLocation(base + "." + action, p.getLocation());
            p.sendMessage("Граница арены " + action + " сохранена."); return;
        }
        if (action.equals("setgenerator")) {
            if (a.length < 4) { p.sendMessage("/kafen arena setgenerator <имя> <команда>"); return; }
            saveLocation(base + ".generators." + a[3].toLowerCase(Locale.ROOT), p.getLocation());
            p.sendMessage("Генератор железа команды " + a[3] + " сохранён."); return;
        }
        if (action.equals("setspectator")) {
            saveLocation(base + ".spectator", p.getLocation());
            p.sendMessage("Точка зрителей сохранена."); return;
        }
        if (action.equals("setchest")) {
            Block target = p.getTargetBlockExact(6);
            if (target == null || !(target.getState() instanceof Chest)) { p.sendMessage("Посмотри на сундук с расстояния до 6 блоков."); return; }
            String key = base + ".chests";
            List<String> values = getConfig().getStringList(key);
            values.add(locKey(target.getLocation())); getConfig().set(key, values); saveConfig();
            p.sendMessage("Сундук добавлен на арену."); return;
        }
        p.sendMessage("Неизвестная команда настройки.");
    }

    private String locKey(Location l) { return l.getWorld().getName()+","+l.getBlockX()+","+l.getBlockY()+","+l.getBlockZ(); }
    private void saveBlock(String path, Location l) {
        getConfig().set(path, locKey(l)); saveConfig();
    }
    private Location parseBlock(String raw) {
        if (raw == null) return null; String[] a = raw.split(",");
        if (a.length != 4 || Bukkit.getWorld(a[0]) == null) return null;
        return new Location(Bukkit.getWorld(a[0]), Integer.parseInt(a[1]), Integer.parseInt(a[2]), Integer.parseInt(a[3]));
    }

    private void joinArena(Player p, String id) {
        String path = "arenas." + id;
        if (!getConfig().contains(path + ".mode") || !getConfig().getBoolean(path + ".enabled", true)) { p.sendMessage(ChatColor.RED + "Арена недоступна."); return; }
        if (playerArena.containsKey(p.getUniqueId()) || spectatorArena.containsKey(p.getUniqueId())) { p.sendMessage("Сначала выйди из текущего режима через /kafen lobby."); return; }
        Match match = matches.computeIfAbsent(id, k -> new Match(id, getConfig().getString(path + ".mode")));
        if (match.running) { p.sendMessage("Игра уже началась."); return; }
        match.players.add(p.getUniqueId()); playerArena.put(p.getUniqueId(), id);
        p.getInventory().clear(); p.setGameMode(GameMode.ADVENTURE);
        p.sendMessage(ChatColor.LIGHT_PURPLE + "KAFEN » " + ChatColor.GRAY + "Ты в очереди на " + id + ". Игроков: " + match.players.size());
        if (match.players.size() >= getConfig().getInt("settings.min-players", 2)) beginCountdown(id);
    }

    private void beginCountdown(String id) {
        Match m = matches.get(id);
        if (m == null || m.running || m.countdownTask != null) return;
        int minimum = getConfig().getInt("settings.min-players", 2);
        if (m.players.size() < minimum) return;
        final int[] remaining = {Math.max(3, getConfig().getInt("settings.countdown-seconds", 15))};
        broadcast(m, "Матч начнётся через " + remaining[0] + " сек.");
        m.countdownTask = Bukkit.getScheduler().runTaskTimer(this, () -> {
            if (m.players.size() < minimum) {
                m.countdownTask.cancel();
                m.countdownTask = null;
                broadcast(m, "Недостаточно игроков. Обратный отсчёт отменён.");
                return;
            }
            remaining[0]--;
            if (remaining[0] <= 0) {
                m.countdownTask.cancel();
                m.countdownTask = null;
                startMatch(id);
            } else if (remaining[0] <= 5 || remaining[0] % 5 == 0) {
                broadcast(m, "Старт через " + remaining[0] + " сек.");
            }
        }, 20L, 20L);
    }

    private void startMatch(String id) {
        Match m = matches.get(id);
        if (m == null || m.running) return;
        if (m.countdownTask != null) { m.countdownTask.cancel(); m.countdownTask = null; }
        String base = "arenas." + id, mode = m.mode;
        ConfigurationSectionView config = new ConfigurationSectionView(this, base);
        List<String> spawns = config.keys("spawns");
        if (m.players.size() < getConfig().getInt("settings.min-players", 2)) { broadcast(m, "Нужно минимум 2 игрока."); return; }
        if (spawns.size() < 2) { broadcast(m, "Настрой минимум 2 точки появления."); return; }
        if (mode.equals("bedwars")) {
            List<String> teams = config.keys("beds");
            if (teams.size() < 2) { broadcast(m, "Для BedWars настрой минимум 2 кровати команд."); return; }
            for (String team : teams) if (config.location("spawns." + team) == null) { broadcast(m, "Не настроена точка появления команды " + team + "."); return; }
            Collections.shuffle(teams);
            for (int i=0;i<teams.size();i++) m.beds.put(teams.get(i), true);
            int i=0;
            for (UUID uuid : m.players) {
                Player p=Bukkit.getPlayer(uuid); if (p==null) continue;
                String team=teams.get(i++ % teams.size()); m.team.put(uuid, team); playerTeam.put(uuid,team);
                p.teleport(config.location("spawns."+team)); p.setGameMode(GameMode.SURVIVAL);
                p.sendMessage(ChatColor.GREEN+"BedWars: команда "+team);
            }
        } else {
            for (String spawn : spawns) if (config.location("spawns." + spawn) == null) { broadcast(m, "Не найдена точка появления " + spawn + "."); return; }
            Collections.shuffle(spawns); int i=0;
            for (UUID uuid : m.players) {
                Player p=Bukkit.getPlayer(uuid); if (p==null) continue;
                p.teleport(config.location("spawns."+spawns.get(i++ % spawns.size()))); p.setGameMode(GameMode.SURVIVAL);
            }
            refillChests(id);
        }
        m.running=true;
        for (UUID uuid : m.players) {
            String key = "stats.players." + uuid + ".games";
            getConfig().set(key, getConfig().getInt(key) + 1);
        }
        saveConfig();
        ArenaSnapshot snapshot = captureArena(id);
        if (snapshot != null) arenaSnapshots.put(id, snapshot);
        if (mode.equals("bedwars")) startGenerators(m);
        broadcast(m, mode.equals("bedwars") ? "BedWars начался! Генераторы активированы." : "SkyWars начался!");
    }



    private ArenaSnapshot captureArena(String id) {
        Location one = readLocation("arenas." + id + ".pos1");
        Location two = readLocation("arenas." + id + ".pos2");
        if (one == null || two == null || one.getWorld() == null || !one.getWorld().equals(two.getWorld())) {
            getLogger().warning("Arena " + id + " has no valid pos1/pos2; automatic map reset is disabled.");
            return null;
        }
        int minX=Math.min(one.getBlockX(),two.getBlockX()), maxX=Math.max(one.getBlockX(),two.getBlockX());
        int minY=Math.min(one.getBlockY(),two.getBlockY()), maxY=Math.max(one.getBlockY(),two.getBlockY());
        int minZ=Math.min(one.getBlockZ(),two.getBlockZ()), maxZ=Math.max(one.getBlockZ(),two.getBlockZ());
        long volume=(long)(maxX-minX+1)*(maxY-minY+1)*(maxZ-minZ+1);
        if (volume > 50000) {
            getLogger().warning("Arena " + id + " region is too large (" + volume + " blocks; limit 50000).");
            return null;
        }
        List<BlockState> states = new ArrayList<>((int)volume);
        World world=one.getWorld();
        for(int x=minX;x<=maxX;x++) for(int y=minY;y<=maxY;y++) for(int z=minZ;z<=maxZ;z++)
            states.add(world.getBlockAt(x,y,z).getState());
        return new ArenaSnapshot(states, world, minX,minY,minZ,maxX,maxY,maxZ);
    }

    private final class ArenaSnapshot {
        private final List<BlockState> states;
        private final World world;
        private final int minX,minY,minZ,maxX,maxY,maxZ;
        ArenaSnapshot(List<BlockState> states,World world,int minX,int minY,int minZ,int maxX,int maxY,int maxZ) {
            this.states=states;this.world=world;this.minX=minX;this.minY=minY;this.minZ=minZ;this.maxX=maxX;this.maxY=maxY;this.maxZ=maxZ;
        }
        void restore() {
            for (BlockState state : states) state.update(true, false);
            for (org.bukkit.entity.Entity entity : world.getEntities()) {
                Location l=entity.getLocation();
                if (entity instanceof org.bukkit.entity.Item && l.getBlockX()>=minX && l.getBlockX()<=maxX
                    && l.getBlockY()>=minY && l.getBlockY()<=maxY
                    && l.getBlockZ()>=minZ && l.getBlockZ()<=maxZ) entity.remove();
            }
            getLogger().info("Arena region restored.");
        }
    }

    private void startGenerators(Match match) {
        String path = "arenas." + match.id + ".generators";
        ConfigurationSection section = getConfig().getConfigurationSection(path);
        if (section == null || section.getKeys(false).isEmpty()) {
            broadcast(match, "Генераторы не настроены. Админ: /kafen arena setgenerator " + match.id + " <команда>");
            return;
        }
        int interval = Math.max(2, getConfig().getInt("settings.generator-interval-seconds", 4));
        BukkitTask task = Bukkit.getScheduler().runTaskTimer(this, () -> {
            if (!match.running || !matches.containsKey(match.id)) return;
            for (String team : section.getKeys(false)) {
                Location loc = readLocation(path + "." + team);
                if (loc == null || loc.getWorld() == null) continue;
                loc.getWorld().dropItemNaturally(loc, new ItemStack(Material.IRON_INGOT, 1));
                if (match.teamUpgrades.getOrDefault(team, 0) >= 1 && random.nextBoolean())
                    loc.getWorld().dropItemNaturally(loc, new ItemStack(Material.GOLD_INGOT, 1));
            }
        }, 20L, interval * 20L);
        generatorTasks.put(match.id, task);
    }

    private boolean spend(Player player, Material material, int amount) {
        if (player.getInventory().containsAtLeast(new ItemStack(material), amount)) {
            player.getInventory().removeItem(new ItemStack(material, amount));
            return true;
        }
        player.sendMessage(ChatColor.RED + "Не хватает ресурсов: " + amount + " " + material.name());
        return false;
    }

    private void openShop(Player player) {
        String id = playerArena.get(player.getUniqueId());
        Match match = id == null ? null : matches.get(id);
        if (match == null || !match.running || !match.mode.equals("bedwars")) {
            player.sendMessage(ChatColor.RED + "Магазин доступен только во время матча BedWars."); return;
        }
        Inventory inv = Bukkit.createInventory(null, 27, SHOP_TITLE);
        inv.setItem(10, item(Material.WHITE_WOOL, "16 шерсти", "Цена: 4 железа"));
        inv.setItem(12, item(Material.STONE_SWORD, "Каменный меч", "Цена: 8 железа"));
        inv.setItem(14, item(Material.CHAINMAIL_CHESTPLATE, "Кольчужная броня", "Цена: 24 железа"));
        inv.setItem(16, item(Material.GOLDEN_APPLE, "Золотое яблоко", "Цена: 4 золота"));
        inv.setItem(22, item(Material.BARRIER, "Закрыть"));
        player.openInventory(inv);
    }

    private void handleShopClick(InventoryClickEvent event) {
        event.setCancelled(true);
        if (!(event.getWhoClicked() instanceof Player p) || event.getCurrentItem() == null) return;
        switch (event.getCurrentItem().getType()) {
            case WHITE_WOOL -> { if (spend(p, Material.IRON_INGOT, 4)) p.getInventory().addItem(new ItemStack(Material.WHITE_WOOL, 16)); }
            case STONE_SWORD -> { if (spend(p, Material.IRON_INGOT, 8)) p.getInventory().addItem(new ItemStack(Material.STONE_SWORD)); }
            case CHAINMAIL_CHESTPLATE -> { if (spend(p, Material.IRON_INGOT, 24)) p.getInventory().addItem(new ItemStack(Material.CHAINMAIL_CHESTPLATE)); }
            case GOLDEN_APPLE -> { if (spend(p, Material.GOLD_INGOT, 4)) p.getInventory().addItem(new ItemStack(Material.GOLDEN_APPLE)); }
            default -> { }
        }
    }

    private void openUpgrades(Player player) {
        String id = playerArena.get(player.getUniqueId());
        Match match = id == null ? null : matches.get(id);
        if (match == null || !match.running || !match.mode.equals("bedwars")) {
            player.sendMessage(ChatColor.RED + "Улучшения доступны только во время матча BedWars."); return;
        }
        String team = playerTeam.get(player.getUniqueId());
        Inventory inv = Bukkit.createInventory(null, 27, UPGRADE_TITLE);
        int level = match.teamUpgrades.getOrDefault(team, 0);
        inv.setItem(13, item(Material.GOLD_INGOT, "Улучшить генератор", "Текущий уровень: " + level, "Цена: 8 золота", "Уровень I добавляет золото"));
        player.openInventory(inv);
    }

    private void handleUpgradeClick(InventoryClickEvent event) {
        event.setCancelled(true);
        if (!(event.getWhoClicked() instanceof Player p) || event.getCurrentItem() == null) return;
        String id = playerArena.get(p.getUniqueId());
        Match match = id == null ? null : matches.get(id);
        if (match == null || !match.running) return;
        String team = playerTeam.get(p.getUniqueId());
        if (team == null || match.teamUpgrades.getOrDefault(team, 0) >= 1) {
            p.sendMessage(ChatColor.YELLOW + "Улучшение уже куплено или команда не найдена."); return;
        }
        if (spend(p, Material.GOLD_INGOT, 8)) {
            match.teamUpgrades.put(team, 1);
            broadcast(match, "Команда " + team + " улучшила генератор до уровня I.");
            p.closeInventory();
        }
    }

    private void refillChests(String id) {
        for (String raw : getConfig().getStringList("arenas."+id+".chests")) {
            Location loc=parseBlock(raw); if (loc==null) continue;
            Block b=loc.getBlock(); if (!(b.getState() instanceof Chest chest)) continue;
            chest.getBlockInventory().clear();
            Material[] loot={Material.STONE_SWORD,Material.IRON_SWORD,Material.BOW,Material.ARROW,Material.COOKED_BEEF,Material.GOLDEN_APPLE,Material.IRON_INGOT,Material.OAK_PLANKS,Material.WATER_BUCKET};
            for (int i=0;i<3;i++) chest.getBlockInventory().addItem(new ItemStack(loot[random.nextInt(loot.length)],1+random.nextInt(4)));
        }
    }

    @EventHandler public void onBedBreak(BlockBreakEvent e) {
        String id=playerArena.get(e.getPlayer().getUniqueId()); if (id==null) return;
        Match m=matches.get(id); if (m==null || !m.running || !m.mode.equals("bedwars")) return;
        for (String team : new ArrayList<>(m.beds.keySet())) {
            Location bed=parseBlock(getConfig().getString("arenas."+id+".beds."+team));
            if (bed!=null && bed.getWorld().equals(e.getBlock().getWorld()) && bed.distance(e.getBlock().getLocation())<=1.5 && m.beds.get(team)) {
                if (team.equals(playerTeam.get(e.getPlayer().getUniqueId()))) { e.setCancelled(true); e.getPlayer().sendMessage("Нельзя ломать свою кровать."); return; }
                m.beds.put(team,false); broadcast(m,"Кровать команды "+team+" уничтожена!"); return;
            }
        }
    }

    @EventHandler public void onDeath(org.bukkit.event.entity.PlayerDeathEvent e) {
        Player p=e.getEntity();
        if (p.getKiller() != null && !p.getKiller().getUniqueId().equals(p.getUniqueId())) {
            String killsKey = "stats.players." + p.getKiller().getUniqueId() + ".kills";
            getConfig().set(killsKey, getConfig().getInt(killsKey) + 1); saveConfig();
        }
        String id=playerArena.get(p.getUniqueId()); if (id==null) return;
        Match m=matches.get(id); if (m==null || !m.running) return;
        if (m.mode.equals("bedwars") && m.beds.getOrDefault(playerTeam.get(p.getUniqueId()),false)) {
            p.sendMessage(ChatColor.GREEN + "Твоя кровать цела — ты возродишься.");
        } else eliminate(p,"выбывает из игры.");
    }

    @EventHandler public void onRespawn(PlayerRespawnEvent e) {
        String id=playerArena.get(e.getPlayer().getUniqueId()); if (id==null) { Location l=readLocation("lobby"); if(l!=null)e.setRespawnLocation(l); return; }
        Match m=matches.get(id);
        if (m!=null && m.mode.equals("bedwars") && m.beds.getOrDefault(playerTeam.get(e.getPlayer().getUniqueId()),false))
            e.setRespawnLocation(readLocation("arenas."+id+".spawns."+playerTeam.get(e.getPlayer().getUniqueId())));
    }

    private void spectate(Player player, String id) {
        Match match = matches.get(id);
        if (match == null || !match.running) {
            player.sendMessage(ChatColor.RED + "Матч не найден или ещё не начался.");
            return;
        }
        if (playerArena.containsKey(player.getUniqueId())) {
            player.sendMessage(ChatColor.RED + "Сначала заверши участие в текущем матче.");
            return;
        }
        if (spectatorArena.containsKey(player.getUniqueId())) sendLobby(player);
        Location target = readLocation("arenas." + id + ".spectator");
        if (target == null) {
            ConfigurationSection spawns = getConfig().getConfigurationSection("arenas." + id + ".spawns");
            if (spawns != null && !spawns.getKeys(false).isEmpty()) {
                target = readLocation("arenas." + id + ".spawns." + spawns.getKeys(false).iterator().next());
            }
        }
        if (target == null) {
            player.sendMessage(ChatColor.RED + "У арены не настроена точка для зрителей.");
            return;
        }
        match.spectators.add(player.getUniqueId());
        spectatorArena.put(player.getUniqueId(), id);
        player.getInventory().clear();
        player.setGameMode(GameMode.SPECTATOR);
        player.teleport(target);
        player.sendMessage(ChatColor.LIGHT_PURPLE + "KAFEN » " + ChatColor.GRAY + "Ты наблюдаешь за матчем " + id + ". /kafen lobby — выйти.");
    }

    private void eliminate(Player p,String reason) {
        String id=playerArena.remove(p.getUniqueId()); playerTeam.remove(p.getUniqueId());
        if (id==null) return; Match m=matches.get(id); if(m==null)return;
        m.players.remove(p.getUniqueId()); broadcast(m,p.getName()+" "+reason);
        if (p.isOnline()) Bukkit.getScheduler().runTask(this,()->sendLobby(p));
        if (m.running && m.players.size()<=1) finish(m,m.players.isEmpty()?null:Bukkit.getPlayer(m.players.iterator().next()),"Игра завершена.");
    }
    private void finish(Match m,Player winner,String message) {
        if (winner != null) {
            String key = "stats.players." + winner.getUniqueId() + ".wins";
            getConfig().set(key, getConfig().getInt(key) + 1);
            saveConfig();
        }
        broadcast(m,message+(winner==null?"":" Победитель: "+winner.getName()));
        ArenaSnapshot snapshot = arenaSnapshots.remove(m.id);
        if (snapshot != null) Bukkit.getScheduler().runTaskLater(this, snapshot::restore, 40L);
        for(UUID u:new ArrayList<>(m.players)){ Player p=Bukkit.getPlayer(u); playerArena.remove(u);playerTeam.remove(u);if(p!=null)sendLobby(p);}
        for (UUID u : new ArrayList<>(m.spectators)) {
            Player spectator = Bukkit.getPlayer(u);
            spectatorArena.remove(u);
            if (spectator != null) sendLobby(spectator);
        }
        m.spectators.clear();
        BukkitTask generator = generatorTasks.remove(m.id);
        if (generator != null) generator.cancel();
        if (m.countdownTask != null) { m.countdownTask.cancel(); m.countdownTask = null; }
        m.players.clear();m.running=false;m.beds.clear();m.team.clear();matches.remove(m.id);
    }
    private void broadcast(Match m,String msg){ for(UUID u:m.players){Player p=Bukkit.getPlayer(u);if(p!=null)p.sendMessage(ChatColor.LIGHT_PURPLE+"KAFEN » "+ChatColor.GRAY+msg);} }
    private static final class Match {
        final String id,mode; final Set<UUID> players=new LinkedHashSet<>(); final Set<UUID> spectators=new LinkedHashSet<>(); final Map<String,Boolean>beds=new HashMap<>(); final Map<UUID,String>team=new HashMap<>(); final Map<String,Integer> teamUpgrades=new HashMap<>(); BukkitTask countdownTask; boolean running;
        Match(String id,String mode){this.id=id;this.mode=mode;}
    }
    private static final class ConfigurationSectionView {
        final KafenNetwork plugin; final String path;
        ConfigurationSectionView(KafenNetwork p,String path){plugin=p;this.path=path;}
        List<String> keys(String child){ if(!plugin.getConfig().isConfigurationSection(path+"."+child))return new ArrayList<>(); return new ArrayList<>(plugin.getConfig().getConfigurationSection(path+"."+child).getKeys(false));}
        Location location(String child){return plugin.readLocation(path+"."+child);}
    }
}
