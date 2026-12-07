<?php
// Golden: addons_html (com e sem refino) e suite_html para uma amostra de registros de todas as listas.
// Grava também os campos e o JSON bruto de cada registro, para o teste rodar o TS na mesma entrada.
require '/var/www/html/inc/app.php';
require '/var/www/html/inc/fields.php';
$out = ['lists' => [], 'records' => []];
foreach (lists() as $idx => $l) {
    [$fields] = list_fields($idx);
    $cands = [];
    $special = [];
    foreach (q('SELECT id, data FROM el_record WHERE list = ? ORDER BY pos', [$idx]) as $r) {
        $v = array_combine($fields, json_decode($r['data'], true));
        $isSuite = $l['name'] === 'SUITE_ESSENCE';
        $a = $isSuite ? '' : addons_html($v);
        $s = $isSuite ? suite_html($v) : '';
        if ($a === '' && $s === '') continue;
        // casos raros que a amostra regular pode não pegar: até 2 de cada
        foreach (['or crafted', 'Unique addon', 'In weapons', 'Refinement'] as $mark) {
            if (str_contains($a, $mark) && ($special[$mark] ?? 0) < 2) {
                $special[$mark] = ($special[$mark] ?? 0) + 1;
                $out['records'][] = ['list' => $idx, 'id' => (int)$r['id'], 'data' => $r['data'], 'addons' => $a,
                                     'addonsNoRefine' => addons_html($v, false), 'suite' => ''];
                continue 2;
            }
        }
        if (count($cands) >= 600) continue;
        $cands[] = ['list' => $idx, 'id' => (int)$r['id'], 'data' => $r['data'], 'addons' => $a,
                    'addonsNoRefine' => $isSuite ? '' : addons_html($v, false), 'suite' => $s];
    }
    if (!$cands) continue;
    $out['lists'][$idx] = ['name' => $l['name'], 'fields' => $fields];
    $n = count($cands);
    $step = max(1, intdiv($n, 8));
    for ($i = 0; $i < $n && $i < 8 * $step; $i += $step) $out['records'][] = $cands[$i];
}
echo json_encode($out, JSON_UNESCAPED_UNICODE);
