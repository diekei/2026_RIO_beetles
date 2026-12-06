# rio_plots.R
# Recreate the RIO classifier's three plots from an exported CSV, as a starting point
# for your own figures and analyses.
#
# Usage: export the CSV from the RIO classifier ("Download CSV" or "Back up now"),
# set `csv_file` below, then run the script. Requires ggplot2: install.packages("ggplot2")
#
# Note: several estimates often come from one study or species pair, so they are not
# independent. These plots are for exploring; model that structure in formal tests
# (e.g. mixed models with study or pair as a random effect).

library(ggplot2)

csv_file <- "rio_estimates.csv"

# ---- Read and prepare -------------------------------------------------------
rio <- read.csv(csv_file, stringsAsFactors = FALSE, check.names = FALSE, na.strings = c("", "NA"))
rio$RI <- suppressWarnings(as.numeric(rio$RI))
rio <- rio[!is.na(rio$RI), ]
rio$isolation_of_lineage <- as.character(rio$isolation_of_lineage)

not_recorded <- "Not recorded"
fill_nr <- function(x) { x <- as.character(x); x[is.na(x) | x == ""] <- not_recorded; x }

# Taxonomy for the pair: one value if both lineages share it, "A / B" if they differ
pair_level <- function(a, b) {
  a <- ifelse(is.na(a), "", as.character(a)); b <- ifelse(is.na(b), "", as.character(b))
  out <- ifelse(a == "" & b == "", not_recorded,
         ifelse(a != "" & b != "" & a != b, paste(a, b, sep = " / "), ifelse(a != "", a, b)))
  out
}
for (lvl in c("class", "order", "family", "genus")) {
  rio[[lvl]] <- pair_level(rio[[paste0("l1_", lvl)]], rio[[paste0("l2_", lvl)]])
}
rio$species <- pair_level(
  ifelse(is.na(rio$l1_genus) | is.na(rio$l1_species), NA, paste(rio$l1_genus, rio$l1_species)),
  ifelse(is.na(rio$l2_genus) | is.na(rio$l2_species), NA, paste(rio$l2_genus, rio$l2_species)))
rio$pair <- paste(pmin(rio$lineage_1, rio$lineage_2), pmax(rio$lineage_1, rio$lineage_2), sep = " x ")
rio$geographic_relationship <- fill_nr(rio$pair_geo)
rio$coder <- fill_nr(rio$coder)
rio$context <- fill_nr(rio$RIO_context_term)
rio$component <- fill_nr(rio$RIO_component_term)

# Barrier stages in life-cycle order; broader terms that span several stages go last
stage_levels <- c("Immigrant viability", "Spatial separation", "Temporal separation",
  "Transfer of meiotic products (vector or pairing)", "Fertility (gamete quantity or performance)",
  "Cross-fertility", "F1 hybrid viability", "F1 pre-encounter (spatial, temporal)",
  "F1 post-encounter (transfer, fertility)", "Later hybrid generations (not in RIO v1)")
present <- unique(rio$barrier_stage)
rio$barrier_stage <- factor(rio$barrier_stage,
  levels = rev(c(stage_levels[stage_levels %in% present], sort(setdiff(present, stage_levels)))))

# Colours and shapes, matching the tool (light mode). The "Mid Century Modern" swatches in a fixed order where each
# next colour is the one most different from all before it, so the first few are the most distinct. Groups are ranked
# by how many estimates they have; group i gets colour i and shape i (shapes cycle every 7). Beyond 28 groups, and
# "Not recorded", are grey.
pal <- c("#0e336a", "#fe7e3c", "#01bdb5", "#6e741e", "#710304", "#c31924", "#397995", "#a67650", "#e98398", "#533918",
         "#d99d24", "#79cec9", "#8b604f", "#e16a63", "#03414e", "#80b2ab", "#d97b23", "#8c8751", "#8f6e07", "#41afc0",
         "#4e807f", "#facc38", "#feb7bd", "#aae3d2", "#f8b681", "#c7cb54", "#b0d2d4", "#f7e9ce")
other_grey <- "#acacac"
shape_set <- c(21, 22, 24, 23, 25, 3, 8)   # circle, square, triangle, diamond, down-triangle, plus, star
group_scales <- function(values) {
  lev <- names(sort(table(values), decreasing = TRUE))
  lev <- c(setdiff(lev, not_recorded), intersect(lev, not_recorded))
  n <- min(length(pal), length(setdiff(lev, not_recorded)))
  cols <- setNames(rep(other_grey, length(lev)), lev); cols[seq_len(n)] <- pal[seq_len(n)]
  shp <- setNames(rep(21, length(lev)), lev); shp[seq_len(n)] <- shape_set[(seq_len(n) - 1) %% length(shape_set) + 1]
  list(scale_colour_manual(values = cols, name = NULL), scale_fill_manual(values = cols, name = NULL),
       scale_shape_manual(values = shp, name = NULL))
}

# ---- 1. RI dot plot ---------------------------------------------------------
# Change these to any column: barrier_stage, component, prezygotic_postzygotic, context,
# isolation_of, study, pair, geographic_relationship, class, order, family, genus, species, coder
group_by  <- "barrier_stage"
colour_by <- "prezygotic_postzygotic"

p1 <- ggplot(rio, aes(x = RI, y = .data[[group_by]], colour = .data[[colour_by]], fill = .data[[colour_by]], shape = .data[[colour_by]])) +
  geom_vline(xintercept = 0, colour = "grey70") +
  geom_point(position = position_jitter(width = 0, height = 0.15, seed = 1), size = 2.5) +
  stat_summary(aes(group = .data[[group_by]]), fun = median, geom = "point", shape = 124,
               size = 7, colour = "black", orientation = "y") +
  expand_limits(x = c(-1, 1)) +
  group_scales(rio[[colour_by]]) +
  labs(x = "RI (-1 to 1; 0 = no isolation, 1 = complete)", y = NULL,
       caption = "Black ticks: median per group") +
  theme_minimal(base_size = 12) + theme(legend.position = "bottom")
print(p1)
ggsave("rio_dotplot.png", p1, width = 8, height = 5, dpi = 300)

# ---- 2. Asymmetry -----------------------------------------------------------
# Pairs the two directions of the same barrier: same study, setup, barrier name and coder
rio$key <- paste(rio$study, rio$setup, tolower(trimws(rio$barrier)), rio$coder, sep = "|")
d1 <- rio[rio$isolation_of_lineage == "1", ]; d1 <- d1[!duplicated(d1$key), ]
d2 <- rio[rio$isolation_of_lineage == "2", ]; d2 <- d2[!duplicated(d2$key), c("key", "RI")]
asym <- merge(d1, d2, by = "key", suffixes = c("_1", "_2"))
asym_colour <- "prezygotic_postzygotic"

if (nrow(asym) > 0) {
  p2 <- ggplot(asym, aes(x = RI_1, y = RI_2, colour = .data[[asym_colour]], fill = .data[[asym_colour]], shape = .data[[asym_colour]])) +
    geom_hline(yintercept = 0, colour = "grey85") + geom_vline(xintercept = 0, colour = "grey85") +
    geom_abline(slope = 1, intercept = 0, linetype = "dashed", colour = "grey50") +
    geom_point(size = 2.5) +
    coord_equal(xlim = c(-1, 1), ylim = c(-1, 1)) +
    group_scales(asym[[asym_colour]]) +
    labs(x = "Isolation of lineage 1 (RI)", y = "Isolation of lineage 2 (RI)",
         caption = "Dashed line: symmetric isolation") +
    theme_minimal(base_size = 12) + theme(legend.position = "bottom")
  print(p2)
  ggsave("rio_asymmetry.png", p2, width = 6, height = 6.5, dpi = 300)
} else message("No barrier was estimated in both directions; skipping the asymmetry plot.")

# ---- 3. Coverage ------------------------------------------------------------
count_by <- "barrier_stage"   # any column listed for the dot plot
unit     <- "estimates"       # "estimates", "studies" or "pairs"

unit_id <- switch(unit, estimates = rio$id, studies = rio$study, pairs = rio$pair)
cov <- aggregate(unit_id ~ group, data = data.frame(unit_id = unit_id, group = as.character(rio[[count_by]])),
                 FUN = function(x) length(unique(x)))
names(cov) <- c("group", "n")
cov$group <- if (count_by == "barrier_stage") factor(cov$group, levels = levels(rio$barrier_stage)) else reorder(cov$group, cov$n)

p3 <- ggplot(cov, aes(x = n, y = group)) +
  geom_col(fill = pal[1], width = 0.6) +
  geom_text(aes(label = n), hjust = -0.4, size = 3.5) +
  scale_x_continuous(expand = expansion(mult = c(0, 0.12))) +
  labs(x = paste("Number of", unit), y = NULL) +
  theme_minimal(base_size = 12)
print(p3)
ggsave("rio_coverage.png", p3, width = 8, height = 5, dpi = 300)
