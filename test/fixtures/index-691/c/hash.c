/* hash.c - open addressing with linear probing. */
#include <string.h>
#include "hash.h"

enum slot_state { EMPTY = 0, FULL = 1, TOMBSTONE = 2 };

union slot_value {
    int number;
    void *pointer;
};

typedef struct {
    char key[64];
    int value;
    unsigned char state;
} entry_t;

struct hash_table {
    entry_t *slots;
    unsigned capacity;
    unsigned used;
};

static unsigned hash_key(const char *key)
{
    unsigned h = 2166136261u;
    while (*key != '\0') {
        h ^= (unsigned char)*key++;
        h *= 16777619u;
    }
    return h;
}

hash_table_t *hash_new(unsigned capacity)
{
    hash_table_t *table = malloc(sizeof *table);
    if (table == NULL) {
        return NULL;
    }
    table->slots = calloc(capacity, sizeof *table->slots);
    table->capacity = capacity;
    table->used = 0;
    return table;
}

int hash_put(hash_table_t *table, const char *key, int value)
{
    unsigned i = hash_key(key) % table->capacity;
    unsigned probes = 0;
    while (table->slots[i].state == FULL && probes < table->capacity) {
        if (strcmp(table->slots[i].key, key) == 0) {
            table->slots[i].value = value;
            return 0;
        }
        i = (i + 1) % table->capacity;
        probes++;
    }
    if (probes == table->capacity) {
        return -1;
    }
    strncpy(table->slots[i].key, key, sizeof table->slots[i].key - 1);
    table->slots[i].value = value;
    table->slots[i].state = FULL;
    table->used++;
    return 0;
}

int hash_get(const hash_table_t *table, const char *key, int *out)
{
    unsigned i = hash_key(key) % table->capacity;
    unsigned probes = 0;
    while (probes < table->capacity) {
        if (table->slots[i].state == EMPTY) {
            break;
        }
        if (table->slots[i].state == FULL && strcmp(table->slots[i].key, key) == 0) {
            *out = table->slots[i].value;
            return 0;
        }
        i = (i + 1) % table->capacity;
        probes++;
    }
    return -1;
}
