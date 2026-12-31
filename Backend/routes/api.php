<?php

use App\Http\Controllers\AuthController;
use App\Http\Controllers\EmergencyController;
use App\Http\Controllers\ProfileController;
use App\Http\Controllers\ResidentController;
use App\Http\Controllers\RoleController;
use Illuminate\Support\Facades\Route;

Route::post('/login', [AuthController::class, 'login']);

Route::middleware('auth:sanctum')->group(function () {
    Route::get('/me', [AuthController::class, 'me']);
    Route::post('/logout', [AuthController::class, 'logout']);
    Route::put('/profile', [ProfileController::class, 'update']);
    Route::put('/profile/password', [ProfileController::class, 'updatePassword']);

    Route::get('/emergencies/active', [EmergencyController::class, 'active']);
    Route::get('/emergencies', [EmergencyController::class, 'index']);
    Route::post('/emergencies', [EmergencyController::class, 'store']);
    Route::get('/emergencies/{emergency}', [EmergencyController::class, 'show']);
    Route::post('/emergencies/{emergency}/respond', [EmergencyController::class, 'respond']);
    Route::delete('/emergencies/{emergency}/respond', [EmergencyController::class, 'cancelRespond']);
    Route::post('/emergencies/{emergency}/resolve', [EmergencyController::class, 'resolve']);

    // Fitur pengurus (Ketua RT & Owner)
    Route::middleware('role:admin,owner')->prefix('admin')->group(function () {
        Route::get('/residents', [ResidentController::class, 'index']);
        Route::post('/residents', [ResidentController::class, 'store']);
        Route::put('/residents/{user}', [ResidentController::class, 'update']);
        Route::delete('/residents/{user}', [ResidentController::class, 'destroy']);
        Route::post('/residents/{user}/suspend', [ResidentController::class, 'suspend']);
        Route::delete('/residents/{user}/suspend', [ResidentController::class, 'unsuspend']);
    });

    // Fitur khusus Owner (pemilik aplikasi)
    Route::middleware('role:owner')->prefix('owner')->group(function () {
        Route::put('/users/{user}/role', [RoleController::class, 'update']);
    });
});
