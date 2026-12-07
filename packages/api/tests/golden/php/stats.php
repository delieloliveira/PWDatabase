<?php
// Golden: stats_html para uma amostra de itens de cada lista, com o subtipo de arma que o PHP consultou.
require '/var/www/html/inc/app.php';
require '/var/www/html/inc/fields.php';
$out = ['lists' => [], 'records' => []];
$subL = list_idx('WEAPON_SUB_TYPE');
foreach (lists() as $idx => $l) {
    if (!$l['is_item']) continue;
    [$fields] = list_fields($idx);
    $cands = []; $noSub = 0; $special = [];
    foreach (q('SELECT id, data FROM el_record WHERE list = ? ORDER BY pos', [$idx]) as $r) {
        $v = array_combine($fields, json_decode($r['data'], true));
        $h = stats_html($v);
        if ($h === '') continue;
        // ramos raros que a amostra regular não pega: dano com máximo sorteado (~), Reputation, modo 2
        $marks = ['tilde' => str_contains($h, '~'), 'reputation' => str_contains($h, 'Reputation'),
                  'mode2' => (int)($v['short_range_mode'] ?? -1) === 2];
        $mark = array_key_first(array_filter($marks, fn($hit, $k) => $hit && ($special[$k] ?? 0) < 3, ARRAY_FILTER_USE_BOTH));
        if ($mark === null && count($cands) >= 800) continue;
        $sub = null;
        if (($sid = (int)($v['id_sub_type'] ?? 0)) > 0 && $subL !== null && ($s = record($subL, $sid))) {
            $sub = ['attackSpeed' => (float)($s['values']['attack_speed'] ?? 0), 'attackShortRange' => (float)($s['values']['attack_short_range'] ?? 0)];
        }
        $rec = ['list' => $idx, 'id' => (int)$r['id'], 'data' => $r['data'], 'subType' => $sub, 'html' => $h];
        if (isset($v['short_range_mode']) && $sub === null && $noSub < 2) { $noSub++; $out['records'][] = $rec; continue; }
        if ($mark !== null) { $special[$mark] = ($special[$mark] ?? 0) + 1; $out['records'][] = $rec; continue; }
        $cands[] = $rec;
    }
    if (!$cands && !$noSub) continue;
    $out['lists'][$idx] = ['name' => $l['name'], 'fields' => $fields];
    $n = count($cands);
    $step = max(1, intdiv($n, 10));
    for ($i = 0; $i < $n && $i < 10 * $step; $i += $step) $out['records'][] = $cands[$i];
}
echo json_encode($out, JSON_UNESCAPED_UNICODE);
