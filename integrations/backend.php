<?php
// Include in development only. Pass a static route template, never a raw URL.
function bbtr_start_trace(string $routeTemplate, string $logFile): void {
    $start = hrtime(true);
    register_shutdown_function(static function () use ($routeTemplate, $logFile, $start) {
        $row = ['at' => (int) round(microtime(true)*1000),
                'method' => $_SERVER['REQUEST_METHOD'] ?? 'CLI',
                'route' => $routeTemplate, 'status' => http_response_code() ?: 200,
                'durationMs' => round((hrtime(true)-$start)/1000000, 2)];
        file_put_contents($logFile, json_encode($row) . PHP_EOL, FILE_APPEND | LOCK_EX);
    });
}
