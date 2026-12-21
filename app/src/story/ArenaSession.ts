/** Exercise arena has no story progression or stored rewards. */
export class ArenaSession{
 readonly active=false;
 markers(){return []}
 subject(){return null}
 prompt(){return ''}
 interact(){return false}
 update(){}
 hideButton(){}
 close(){}
 next(){}
 toggleJournal(){}
}
