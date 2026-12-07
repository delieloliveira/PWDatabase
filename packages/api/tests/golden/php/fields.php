<?php
// Golden: classificação de cada nome de campo distinto do el_list.fields, pelas funções do site PHP.
require '/var/www/html/inc/app.php';
require '/var/www/html/inc/fields.php';
$names = [];
foreach (q('SELECT fields FROM el_list') as $r) foreach (json_decode($r['fields'], true) as $f) $names[$f] = true;
ksort($names, SORT_STRING);
$out = [];
foreach (array_keys($names) as $f) {
    $f = (string)$f;
    $out[$f] = (field_is_addon($f) ? 'a' : '-') . (field_may_be_item($f) ? 'i' : '-') . (field_is_class_mask($f) ? 'c' : '-');
}
echo json_encode($out, JSON_UNESCAPED_UNICODE | JSON_PRETTY_PRINT);
