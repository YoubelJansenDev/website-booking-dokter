package main

import (
	"encoding/base64"
	"fmt"
	"os"

	"golang.org/x/crypto/argon2"
)

// genhash: alat bantu satu kali untuk membuat hash argon2id format PHC.
// Dipakai: go run ./cmd/genhash <password>
// Parameter HARUS sama dengan di internal/service/auth.go agar verifyPassword cocok.
func main() {
	if len(os.Args) != 2 {
		fmt.Fprintln(os.Stderr, "pakai: go run ./cmd/genhash <password>")
		os.Exit(1)
	}
	password := os.Args[1]

	const (
		memory  = 19 * 1024 // KiB
		time    = 2
		threads = 1
		keyLen  = 32
	)
	// Salt tetap agar seed deterministik (hanya untuk seed development).
	salt := []byte("rumahsehat-admin-salt")

	key := argon2.IDKey([]byte(password), salt, time, memory, threads, keyLen)
	fmt.Printf("$argon2id$v=%d$m=%d,t=%d,p=%d$%s$%s\n",
		argon2.Version, memory, time, threads,
		base64.RawStdEncoding.EncodeToString(salt),
		base64.RawStdEncoding.EncodeToString(key))
}
