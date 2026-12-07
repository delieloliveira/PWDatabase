<?php
// Golden: sort_sql (com as colunas da lista de itens), class_names/class_chips e as linhas de
// CHARRACTER_CLASS_CONFIG de onde as classes saem.
require '/var/www/html/inc/app.php';
require '/var/www/html/inc/fields.php';
$cols = [
    'name'  => sort_name('Name', 'name'),
    'type'  => ['Type', 'sql' => "COALESCE((SELECT t.name FROM type_name t WHERE t.list = item.list AND t.kind = 'sub' AND t.id = item.sub),
                                  (SELECT l.label FROM el_list l WHERE l.idx = item.list))"],
    'lv'    => ['Req. lv', 'sql' => 'req_level', 'blank' => 'req_level IS NULL', 'class' => 'num'],
    'grade' => ['Grade', 'sql' => 'grade', 'blank' => 'grade IS NULL', 'class' => 'num'],
    'id'    => ['ID', 'sql' => 'id', 'class' => 'num'],
    'multi' => ['Multi', 'sql' => ['a', 'b'], 'class' => 'num'],
];
$sorts = [];
foreach ([['', ''], ['name', 'asc'], ['name', 'desc'], ['type', 'asc'], ['lv', 'desc'], ['grade', 'x'], ['id', 'asc'], ['multi', 'desc'], ['bogus', 'asc']] as [$s, $d]) {
    $_GET = ['sort' => $s, 'dir' => $d];
    $sorts[] = ['sort' => $s, 'dir' => $d, 'sql' => sort_sql($cols, 'DEFAULT', 'name, id')];
}
$l = list_idx('CHARRACTER_CLASS_CONFIG');
[$fields] = list_fields($l);
$cf = array_search('character_class_id', $fields, true);
$rows = [];
foreach (q('SELECT name, data FROM el_record WHERE list = ? ORDER BY pos', [$l]) as $r) {
    $d = json_decode($r['data'], true);
    $rows[] = ['name' => $r['name'], 'classId' => (int)($d[$cf] ?? -1)];
}
$chips = [];
foreach ([0, 1, 3, 2047, 4095, 2048, 1 << 20, 2147483647] as $mask) {
    $h = class_chips($mask);
    preg_match_all('/<span class="cls on[^"]*"[^>]*>/', $h, $m);
    $chips[] = ['mask' => $mask, 'all' => str_contains($h, 'All classes'), 'none' => str_contains($h, '>none<'),
                'on' => count($m[0])];
}
echo json_encode(['natural' => sql_natural(), 'sorts' => $sorts, 'classRows' => $rows, 'classNames' => class_names(), 'chips' => $chips],
    JSON_UNESCAPED_UNICODE | JSON_PRETTY_PRINT);
