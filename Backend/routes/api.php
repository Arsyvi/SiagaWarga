<?php

use App\Http\Controllers\AuthController;
use App\Http\Controllers\EmergencyController;
use App\Http\Controllers\PerumahanController;
use App\Http\Controllers\ProfileController;
use App\Http\Controllers\ResidentController;
use App\Http\Controllers\RoleController;
use Illuminate\Support\Facades\Route;

Route::post('/login', [AuthController::class, 'login']);
Route::post('/register', [AuthController::class, 'register']);
Route::get('/perumahan', [PerumahanController::class, 'publicIndex']);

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

    // Fitur pengurus (Admin & Owner)
    Route::middleware('role:admin,owner')->prefix('admin')->group(function () {
        Route::get('/residents', [ResidentController::class, 'index']);
        Route::post('/residents/{user}/suspend', [ResidentController::class, 'suspend']);
        Route::delete('/residents/{user}/suspend', [ResidentController::class, 'unsuspend']);

        Route::get('/perumahan', [PerumahanController::class, 'index']);
        Route::post('/perumahan', [PerumahanController::class, 'store']);
        Route::put('/perumahan/{perumahan}', [PerumahanController::class, 'update']);
        Route::delete('/perumahan/{perumahan}', [PerumahanController::class, 'destroy']);
    });

    // Fitur khusus Owner
    Route::middleware('role:owner')->prefix('owner')->group(function () {
        Route::put('/users/{user}/role', [RoleController::class, 'update']);
    });
});
